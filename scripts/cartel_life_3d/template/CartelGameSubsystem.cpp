#include "CartelGameSubsystem.h"
#include "CartelCharacter.h"
#include "CartelEntities.h"
#include "CartelGameMode.h"
#include "SCartelHudWidget.h"

#include "Components/DirectionalLightComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/DirectionalLight.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "Engine/PointLight.h"
#include "Engine/PostProcessVolume.h"
#include "Engine/SkyLight.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/World.h"
#include "GameFramework/GameUserSettings.h"
#include "GameFramework/PlayerStart.h"
#include "HAL/FileManager.h"
#include "HAL/PlatformTime.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "Serialization/JsonWriter.h"
#include "Sound/SoundBase.h"
#include "UObject/UObjectGlobals.h"

namespace
{
	AStaticMeshActor* SpawnBlockBox(
		UWorld* World,
		const FVector& Location,
		const FVector& Scale,
		const FLinearColor& Color,
		float Roughness = 0.65f,
		float Metallic = 0.05f,
		const FName Tag = NAME_None)
	{
		if (!World) return nullptr;
		UStaticMesh* Cube = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cube.Cube"));
		if (!Cube) return nullptr;

		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		AStaticMeshActor* Actor = World->SpawnActor<AStaticMeshActor>(Location, FRotator::ZeroRotator, Params);
		if (!Actor) return nullptr;

		if (Tag != NAME_None) Actor->Tags.Add(Tag);
		UStaticMeshComponent* Mesh = Actor->GetStaticMeshComponent();
		if (Mesh)
		{
			Mesh->SetMobility(EComponentMobility::Movable);
			Mesh->SetStaticMesh(Cube);
			Mesh->SetWorldScale3D(Scale);
			Mesh->SetCollisionProfileName(TEXT("BlockAll"));
			if (UMaterialInterface* BaseMat = LoadObject<UMaterialInterface>(nullptr, TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial")))
			{
				if (UMaterialInstanceDynamic* MID = UMaterialInstanceDynamic::Create(BaseMat, Mesh))
				{
					MID->SetVectorParameterValue(TEXT("Color"), Color);
					MID->SetScalarParameterValue(TEXT("Roughness"), Roughness);
					MID->SetScalarParameterValue(TEXT("Metallic"), Metallic);
					Mesh->SetMaterial(0, MID);
				}
			}
		}
		return Actor;
	}

	APointLight* SpawnWarmLamp(UWorld* World, const FVector& Location, const FLinearColor& Color, float Intensity, float Radius)
	{
		if (!World) return nullptr;
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		APointLight* Light = World->SpawnActor<APointLight>(Location, FRotator::ZeroRotator, Params);
		if (Light && Light->PointLightComponent)
		{
			Light->PointLightComponent->SetMobility(EComponentMobility::Movable);
			Light->PointLightComponent->SetLightColor(Color);
			Light->PointLightComponent->SetIntensity(Intensity);
			Light->PointLightComponent->SetAttenuationRadius(Radius);
			Light->PointLightComponent->SetCastShadows(false);
		}
		return Light;
	}
}

void UCartelGameSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);

	State = FCartelGameState();
	SpawnDailyOrders();
	LogActivity(TEXT("CartelLife3D started. Press F1 for Help, Tab for Burner Phone, V for 1st/3rd camera."), ECartelToastTone::Info);

	if (DoesSlotExist(1))
	{
		LastSaveStatus = TEXT("Slot 1 found — press F9 or open DEV (F2) to load");
	}

	PostLoadMapHandle = FCoreUObjectDelegates::PostLoadMapWithWorld.AddUObject(this, &UCartelGameSubsystem::OnPostLoadMap);
	TickerHandle = FTSTicker::GetCoreTicker().AddTicker(FTickerDelegate::CreateUObject(this, &UCartelGameSubsystem::HandleTick), 0.1f);
}

void UCartelGameSubsystem::Deinitialize()
{
	if (PostLoadMapHandle.IsValid())
	{
		FCoreUObjectDelegates::PostLoadMapWithWorld.Remove(PostLoadMapHandle);
		PostLoadMapHandle.Reset();
	}
	if (TickerHandle.IsValid())
	{
		FTSTicker::GetCoreTicker().RemoveTicker(TickerHandle);
		TickerHandle.Reset();
	}
	if (HudRootOverlay.IsValid() && GEngine && GEngine->GameViewport)
	{
		GEngine->GameViewport->RemoveViewportWidgetContent(HudRootOverlay.ToSharedRef());
	}
	HudWidget.Reset();
	HudRootOverlay.Reset();
	Super::Deinitialize();
}

void UCartelGameSubsystem::OnPostLoadMap(UWorld* LoadedWorld)
{
	if (!LoadedWorld || !LoadedWorld->IsGameWorld()) return;
	bWorldPopulatedForCurrentMap = false;
	EnsureWorldAndHudReady(LoadedWorld);
}

void UCartelGameSubsystem::EnsureWorldAndHudReady(UWorld* World)
{
	if (!World || !World->IsGameWorld()) return;
	CachedWorld = World;
	AttachHudWidget(World);

	if (!bWorldPopulatedForCurrentMap)
	{
		bWorldPopulatedForCurrentMap = true;
		PopulateWorldEntities(World);
		UpdateSunLighting(World);

		// Place player nicely inside or at the Apartment front step if default spawn is off
		if (ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(World, 0)))
		{
			const FVector Loc = Player->GetActorLocation();
			if (Loc.Size2D() < 50.f)
			{
				Player->SetActorLocation(FVector(-520.f, 0.f, 110.f));
			}
		}

		PushToast(
			TEXT("Welcome to CartelLife3D"),
			TEXT("Start broke! Rob pedestrians [E] -> buy Raw from Trey (Dealer) -> sell -> wash. Settings [O] | Phone [Tab] | Help [F1]."),
			ECartelToastTone::Info,
			8.0);
	}
	BumpRevision();
}

void UCartelGameSubsystem::AttachHudWidget(UWorld* World)
{
	if (!World || !GEngine || !GEngine->GameViewport) return;
	if (HudRootOverlay.IsValid()) return;

	HudWidget = SNew(SCartelHudWidget).Subsystem(this);
	HudRootOverlay = HudWidget;
	GEngine->GameViewport->AddViewportWidgetContent(HudRootOverlay.ToSharedRef(), 25);
}

void UCartelGameSubsystem::PopulateWorldEntities(UWorld* World)
{
	if (!World) return;

	// Avoid duplicating if already populated
	TArray<AActor*> ExistingStations;
	UGameplayStatics::GetAllActorsOfClass(World, ACartelStation::StaticClass(), ExistingStations);
	if (ExistingStations.Num() > 0)
	{
		ApplyCashPalletVisibility();
		ApplyCrewVisibility();
		ApplyTurfVisuals();
		ApplyUpgradeEffectsToPlayer();
		return;
	}

	// Check if build_cartel_life_world.py placed CL_Spawn_* markers
	TArray<AActor*> Markers;
	UGameplayStatics::GetAllActorsOfClass(World, AActor::StaticClass(), Markers);
	bool bFoundAnyMarker = false;
	for (AActor* M : Markers)
	{
		if (!M) continue;
		for (const FName& T : M->Tags)
		{
			if (T.ToString().StartsWith(TEXT("CL_Spawn_")))
			{
				bFoundAnyMarker = true;
				break;
			}
		}
		if (bFoundAnyMarker) break;
	}

	if (!bFoundAnyMarker)
	{
		BuildFallbackStreetBlock(World);
	}

	auto SpawnStationAt = [&](ECartelStationKind Kind, const FString& Label, const FVector& Loc, float Yaw = 0.f, const FName ExtraTag = NAME_None) {
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		const FVector GroundLoc = FCartelRealAssets::SnapPointToGround(World, Loc, Loc.Z);
		ACartelStation* St = World->SpawnActor<ACartelStation>(GroundLoc, FRotator(0.f, Yaw, 0.f), Params);
		if (St)
		{
			if (ExtraTag != NAME_None) St->Tags.Add(ExtraTag);
			St->ConfigureStation(Kind, Label);
		}
		return St;
	};

	auto SpawnNpcAt = [&](ECartelNpcRole Role, const FString& Name, const TArray<FVector>& Pts, int32 OrderIdx = -1) {
		if (Pts.Num() == 0) return static_cast<ACartelNPC*>(nullptr);
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		const FVector GroundLoc = FCartelRealAssets::SnapPointToGround(World, Pts[0], Pts[0].Z);
		ACartelNPC* Npc = World->SpawnActor<ACartelNPC>(GroundLoc + FVector(0.f, 0.f, 92.f), FRotator::ZeroRotator, Params);
		if (Npc) Npc->ConfigureNpc(Role, Name, Pts, OrderIdx);
		return Npc;
	};

	// Resolve positions from CL_Spawn_* markers if present, else match fallback block layout
	auto FindMarkerPos = [&](const FString& TagName, const FVector& Fallback) -> FVector {
		for (AActor* M : Markers)
		{
			if (M && M->Tags.Contains(FName(*TagName)))
			{
				return M->GetActorLocation();
			}
		}
		return Fallback;
	};

	SpawnStationAt(ECartelStationKind::PackingTable, TEXT("Packing Table"), FindMarkerPos(TEXT("CL_Spawn_PackingTable"), FVector(-2700.f, -280.f, 0.f)));
	SpawnStationAt(ECartelStationKind::MixingTable, TEXT("Mixing Table"), FindMarkerPos(TEXT("CL_Spawn_MixingTable"), FVector(-2700.f, 120.f, 0.f)));
	SpawnStationAt(ECartelStationKind::ApartmentBed, TEXT("Apartment Bed"), FindMarkerPos(TEXT("CL_Spawn_ApartmentBed"), FVector(-2720.f, 360.f, 0.f)));
	SpawnStationAt(ECartelStationKind::DeadDrop, TEXT("Alley Dead Drop"), FindMarkerPos(TEXT("CL_Spawn_DeadDrop"), FVector(1800.f, -6400.f, 0.f)));
	SpawnStationAt(ECartelStationKind::StreetExchange, TEXT("Street Exchange"), FindMarkerPos(TEXT("CL_Spawn_StreetExchange"), FVector(-1450.f, 3200.f, 0.f)));
	SpawnStationAt(ECartelStationKind::LaundromatBuySign, TEXT("Laundromat Sign"), FindMarkerPos(TEXT("CL_Spawn_LaundromatSign"), FVector(1920.f, -1120.f, 0.f)));
	SpawnStationAt(ECartelStationKind::LaundromatCounter, TEXT("Laundromat Counter"), FindMarkerPos(TEXT("CL_Spawn_LaundromatCounter"), FVector(2600.f, -1400.f, 0.f)));
	SpawnStationAt(ECartelStationKind::GrowHouseSign, TEXT("Grow House Sign"), FindMarkerPos(TEXT("CL_Spawn_GrowHouseSign"), FVector(2960.f, 6560.f, 0.f)));
	SpawnStationAt(ECartelStationKind::GrowHouseRack, TEXT("Grow House Rack"), FindMarkerPos(TEXT("CL_Spawn_GrowHouseRack"), FVector(3350.f, 7350.f, 0.f)));
	SpawnStationAt(ECartelStationKind::WarehouseSign, TEXT("Warehouse Sign"), FindMarkerPos(TEXT("CL_Spawn_WarehouseSign"), FVector(-2460.f, 7120.f, 0.f)));
	SpawnStationAt(ECartelStationKind::WarehouseRack, TEXT("Warehouse Rack"), FindMarkerPos(TEXT("CL_Spawn_WarehouseRack"), FVector(-3720.f, 7480.f, 0.f)));
	SpawnStationAt(ECartelStationKind::MansionSign, TEXT("Mansion Sign"), FindMarkerPos(TEXT("CL_Spawn_MansionSign"), FVector(-2860.f, -7520.f, 0.f)));
	SpawnStationAt(ECartelStationKind::VaultDesk, TEXT("Empire Vault Desk"), FindMarkerPos(TEXT("CL_Spawn_VaultDesk"), FVector(-4120.f, -7800.f, 0.f)));
	// Rival Turf Banners
	SpawnStationAt(ECartelStationKind::TurfMarker, TEXT("Alley Turf"), FindMarkerPos(TEXT("CL_Spawn_TurfAlley"), FVector(2400.f, -7150.f, 0.f)), 0.f, FName(TEXT("CL_Turf_Alley")));
	SpawnStationAt(ECartelStationKind::TurfMarker, TEXT("North Block Turf"), FindMarkerPos(TEXT("CL_Spawn_TurfNorth"), FVector(1650.f, 5850.f, 0.f)), 0.f, FName(TEXT("CL_Turf_North")));
	// Cash pallets strictly inside owned laundering hubs / owned houses
	SpawnStationAt(ECartelStationKind::CashPallet, TEXT("Laundromat Cash Pallet"), FindMarkerPos(TEXT("CL_Spawn_CashPallet_Laundromat"), FVector(2860.f, -1620.f, 0.f)), 0.f, FName(TEXT("CL_Cash_Laundromat")));
	SpawnStationAt(ECartelStationKind::CashPallet, TEXT("Apartment Cash Pallet"), FindMarkerPos(TEXT("CL_Spawn_CashPallet_House"), FVector(-2150.f, -340.f, 0.f)), 0.f, FName(TEXT("CL_Cash_House")));
	SpawnStationAt(ECartelStationKind::CashPallet, TEXT("Grow House Cash Pallet"), FindMarkerPos(TEXT("CL_Spawn_CashPallet_GrowHouse"), FVector(3050.f, 7450.f, 0.f)), 0.f, FName(TEXT("CL_Cash_GrowHouse")));
	SpawnStationAt(ECartelStationKind::CashPallet, TEXT("Warehouse Cash Pallet"), FindMarkerPos(TEXT("CL_Spawn_CashPallet_Warehouse"), FVector(-3100.f, 7680.f, 0.f)), 0.f, FName(TEXT("CL_Cash_Warehouse")));
	SpawnStationAt(ECartelStationKind::CashPallet, TEXT("Mansion Cash Pallet"), FindMarkerPos(TEXT("CL_Spawn_CashPallet_Mansion"), FVector(-3480.f, -8120.f, 0.f)), 0.f, FName(TEXT("CL_Cash_Mansion")));
	// Stealth hiding dumpsters (Alley & North Block)
	SpawnStationAt(ECartelStationKind::HidingSpot, TEXT("Alley Dumpster"), FindMarkerPos(TEXT("CL_Spawn_Dumpster_Alley"), FVector(1450.f, -6100.f, 0.f)), 90.f);
	SpawnStationAt(ECartelStationKind::HidingSpot, TEXT("North Block Dumpster"), FindMarkerPos(TEXT("CL_Spawn_Dumpster_North"), FVector(-1380.f, 4150.f, 0.f)), 90.f);

	// Drivable player street sedan on the Main Avenue
	{
		FActorSpawnParameters CarParams;
		CarParams.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		const FVector RawCarPos = FindMarkerPos(TEXT("CL_Spawn_PlayerCar"), FVector(-340.f, -450.f, 2.f));
		const FVector CarPos = FCartelRealAssets::SnapPointToGround(World, RawCarPos, RawCarPos.Z) + FVector(0.f, 0.f, 2.f);
		World->SpawnActor<ACartelVehicle>(CarPos, FRotator(0.f, 90.f, 0.f), CarParams);
	}

	// Derive world bounds from actual spawned stations so driving & minimap adapt to ANY map (incl. Downtown West!)
	RecomputeWorldBounds(World);
	ApplyMoodyExposureSettings(World);

	const FVector AptPos = FindMarkerPos(TEXT("CL_Spawn_ApartmentBed"), FVector(-2720.f, 360.f, 0.f));
	const FVector DeadDropPos = FindMarkerPos(TEXT("CL_Spawn_DeadDrop"), FVector(1800.f, -6400.f, 0.f));
	const FVector ExchangePos = FindMarkerPos(TEXT("CL_Spawn_StreetExchange"), FVector(-1450.f, 3200.f, 0.f));
	const FVector LaundroPos = FindMarkerPos(TEXT("CL_Spawn_LaundromatSign"), FVector(1920.f, -1120.f, 0.f));
	const FVector GrowPos = FindMarkerPos(TEXT("CL_Spawn_GrowHouseSign"), FVector(2960.f, 6560.f, 0.f));
	const FVector WhPos = FindMarkerPos(TEXT("CL_Spawn_WarehouseSign"), FVector(-2460.f, 7120.f, 0.f));
	const FVector TurfAlleyPos = FindMarkerPos(TEXT("CL_Spawn_TurfAlley"), FVector(2400.f, -7150.f, 0.f));
	const FVector TurfNorthPos = FindMarkerPos(TEXT("CL_Spawn_TurfNorth"), FVector(1650.f, 5850.f, 0.f));

	// Street Buyers patrolling near real streets/hubs
	SpawnNpcAt(ECartelNpcRole::Buyer, TEXT("Marco"), { FMath::Lerp(AptPos, LaundroPos, 0.35), FMath::Lerp(AptPos, ExchangePos, 0.55) }, 0);
	SpawnNpcAt(ECartelNpcRole::Buyer, TEXT("Nadia"), { ExchangePos + FVector(380.f, -220.f, 0.f), ExchangePos + FVector(850.f, 620.f, 0.f) }, 1);
	SpawnNpcAt(ECartelNpcRole::Buyer, TEXT("Trev"), { LaundroPos + FVector(-480.f, -1400.f, 0.f), DeadDropPos + FVector(-680.f, 420.f, 0.f) }, 2);

	// Patrolling Police — single patrol officer covering the entire district
	const FVector CenterPt = (WorldMinBounds + WorldMaxBounds) * 0.5f;
	SpawnNpcAt(
		ECartelNpcRole::Police,
		TEXT("Officer Bell"),
		{
			FVector(CenterPt.X - 420.f, CenterPt.Y + 2600.f, 0.f),
			FVector(CenterPt.X - 420.f, CenterPt.Y - 2600.f, 0.f),
			FVector(CenterPt.X + 420.f, CenterPt.Y - 2600.f, 0.f),
			FVector(CenterPt.X + 420.f, CenterPt.Y + 2600.f, 0.f),
			FVector(CenterPt.X + 1800.f, CenterPt.Y + 900.f, 0.f),
			FVector(CenterPt.X - 1800.f, CenterPt.Y - 900.f, 0.f)
		},
		-1);

	// Local Street Dealer (buy starter Raw with clean or dirty cash)
	SpawnNpcAt(ECartelNpcRole::Dealer, TEXT("Trey (Dealer)"), { FMath::Lerp(AptPos, LaundroPos, 0.22) + FVector(160.f, -240.f, 0.f) }, -1);

	// Roaming Pedestrians (rob for starter clean cash or sell bags to)
	const TArray<FString> PedNames = { TEXT("Marcus"), TEXT("Elena"), TEXT("Samir"), TEXT("Tina"), TEXT("Owen"), TEXT("Priya") };
	for (int32 i = 0; i < PedNames.Num(); ++i)
	{
		const float Angle = static_cast<float>(i) * (2.f * PI / static_cast<float>(PedNames.Num()));
		const FVector P0 = CenterPt + FVector(FMath::Cos(Angle) * 760.f, FMath::Sin(Angle) * 760.f, 0.f);
		const FVector P1 = CenterPt + FVector(FMath::Cos(Angle + 1.1f) * 1450.f, FMath::Sin(Angle + 1.1f) * 1450.f, 0.f);
		SpawnNpcAt(ECartelNpcRole::Pedestrian, PedNames[i], { P0, P1 }, -1);
	}

	// Active Crew Members (visible when hired / unlocked)
	SpawnNpcAt(ECartelNpcRole::Crew, TEXT("Kieran (Lookout)"), { LaundroPos + FVector(180.f, -220.f, 0.f) }, -1);
	SpawnNpcAt(ECartelNpcRole::Crew, TEXT("Dante (Packer)"), { GrowPos + FVector(180.f, 220.f, 0.f) }, -1);
	SpawnNpcAt(ECartelNpcRole::Crew, TEXT("Sasha (Runner)"), { WhPos + FVector(-160.f, 180.f, 0.f) }, -1);

	// Rival Gang Enforcers guarding uncaptured turf
	SpawnNpcAt(ECartelNpcRole::Rival, TEXT("Vex (Redline)"), { TurfAlleyPos + FVector(-160.f, 120.f, 0.f) }, -1);
	SpawnNpcAt(ECartelNpcRole::Rival, TEXT("Rico (Jackals)"), { TurfNorthPos + FVector(160.f, -120.f, 0.f) }, -1);

	ApplyCashPalletVisibility();
	ApplyCrewVisibility();
	ApplyTurfVisuals();
	ApplyUpgradeEffectsToPlayer();
}

void UCartelGameSubsystem::BuildFallbackStreetBlock(UWorld* World)
{
	if (!World) return;

	// Dark urban fallback 220m x 220m city block (if L_CartelBlock_Main hasn't been built yet)
	SpawnBlockBox(World, FVector(0.f, 0.f, -28.f), FVector(220.f, 220.f, 0.4f), FLinearColor(0.14f, 0.145f, 0.155f), 0.78f, 0.02f);
	SpawnBlockBox(World, FVector(0.f, 0.f, -14.f), FVector(14.f, 220.f, 0.24f), FLinearColor(0.05f, 0.055f, 0.065f), 0.34f, 0.06f);
	SpawnBlockBox(World, FVector(-2400.f, 0.f, -6.f), FVector(11.f, 12.f, 0.24f), FLinearColor(0.18f, 0.13f, 0.09f), 0.68f, 0.0f);
	SpawnBlockBox(World, FVector(2600.f, -1400.f, -6.f), FVector(11.f, 10.f, 0.24f), FLinearColor(0.16f, 0.22f, 0.28f), 0.55f, 0.05f);
	SpawnBlockBox(World, FVector(3200.f, 7200.f, -6.f), FVector(11.f, 9.6f, 0.24f), FLinearColor(0.16f, 0.18f, 0.17f), 0.72f, 0.02f);
	SpawnBlockBox(World, FVector(-3400.f, 7400.f, -6.f), FVector(16.f, 11.f, 0.24f), FLinearColor(0.16f, 0.16f, 0.15f), 0.78f, 0.04f);
	SpawnBlockBox(World, FVector(-3800.f, -7800.f, -6.f), FVector(16.f, 12.f, 0.24f), FLinearColor(0.24f, 0.21f, 0.17f), 0.45f, 0.06f);

	// Ensure at least one DirectionalLight exists for Day/Night cycle
	TArray<AActor*> DirLights;
	UGameplayStatics::GetAllActorsOfClass(World, ADirectionalLight::StaticClass(), DirLights);
	if (DirLights.Num() == 0)
	{
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		if (ADirectionalLight* Sun = World->SpawnActor<ADirectionalLight>(FVector(0.f, 0.f, 2200.f), FRotator(-34.f, 38.f, 0.f), Params))
		{
			Sun->GetLightComponent()->SetMobility(EComponentMobility::Movable);
			Sun->GetLightComponent()->SetIntensity(2.35f);
			Sun->GetLightComponent()->SetLightColor(FLinearColor(1.0f, 0.90f, 0.78f));
		}
	}
}

void UCartelGameSubsystem::RecomputeWorldBounds(UWorld* World)
{
	if (!World) return;
	FVector MinP(FLT_MAX, FLT_MAX, 0.f);
	FVector MaxP(-FLT_MAX, -FLT_MAX, 0.f);
	bool bAny = false;
	TArray<AActor*> Stations;
	UGameplayStatics::GetAllActorsOfClass(World, ACartelStation::StaticClass(), Stations);
	for (AActor* A : Stations)
	{
		if (!A) continue;
		const FVector L = A->GetActorLocation();
		MinP.X = FMath::Min(MinP.X, L.X);
		MinP.Y = FMath::Min(MinP.Y, L.Y);
		MaxP.X = FMath::Max(MaxP.X, L.X);
		MaxP.Y = FMath::Max(MaxP.Y, L.Y);
		bAny = true;
	}
	if (bAny)
	{
		WorldMinBounds = FVector(MinP.X - 2400.f, MinP.Y - 2400.f, 0.f);
		WorldMaxBounds = FVector(MaxP.X + 2400.f, MaxP.Y + 2400.f, 0.f);
	}
	else
	{
		WorldMinBounds = FVector(-10600.f, -10600.f, 0.f);
		WorldMaxBounds = FVector(10600.f, 10600.f, 0.f);
	}
}

void UCartelGameSubsystem::ApplyMoodyExposureSettings(UWorld* World)
{
	if (!World) return;
	// Hide UE5's top-left red engine warnings ("LIGHTING NEEDS TO BE REBUILT", etc.) behind HUD
	// and apply gentle runtime FPS improvements for Downtown_West.
	if (GEngine)
	{
		GEngine->Exec(World, TEXT("DisableAllScreenMessages"));
		GEngine->Exec(World, TEXT("r.VolumetricFog 0"));
		GEngine->Exec(World, TEXT("r.Shadow.Virtual.Enable 0"));
	}

	APostProcessVolume* PPV = nullptr;
	TArray<AActor*> Volumes;
	UGameplayStatics::GetAllActorsOfClass(World, APostProcessVolume::StaticClass(), Volumes);
	if (Volumes.Num() > 0)
	{
		PPV = Cast<APostProcessVolume>(Volumes[0]);
	}
	else
	{
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		PPV = World->SpawnActor<APostProcessVolume>(FVector::ZeroVector, FRotator::ZeroRotator, Params);
	}
	if (PPV)
	{
		PPV->bUnbound = true;
		PPV->Settings.bOverride_AutoExposureMethod = true;
		PPV->Settings.AutoExposureMethod = EAutoExposureMethod::AEM_Manual;
		PPV->Settings.bOverride_AutoExposureBias = true;
		PPV->Settings.AutoExposureBias = 0.0f;
		PPV->Settings.bOverride_AutoExposureApplyPhysicalCameraExposure = true;
		PPV->Settings.AutoExposureApplyPhysicalCameraExposure = false;
		PPV->Settings.bOverride_BloomIntensity = true;
		PPV->Settings.BloomIntensity = 0.14f;
		PPV->Settings.bOverride_ColorSaturation = true;
		PPV->Settings.ColorSaturation = FVector4(0.92f, 0.92f, 0.95f, 1.0f);
	}
}

bool UCartelGameSubsystem::IsPointInsideSafeZone(const FVector& Loc, bool bApartmentOnly) const
{
	UWorld* World = CachedWorld.Get();
	if (!World) return false;
	TArray<AActor*> Stations;
	UGameplayStatics::GetAllActorsOfClass(World, ACartelStation::StaticClass(), Stations);
	for (AActor* A : Stations)
	{
		const ACartelStation* St = Cast<ACartelStation>(A);
		if (!St) continue;
		const ECartelStationKind K = St->GetStationKind();
		const bool bValid =
			(K == ECartelStationKind::ApartmentBed) ||
			(!bApartmentOnly && State.bOwnsWarehouse && K == ECartelStationKind::WarehouseRack) ||
			(!bApartmentOnly && State.bOwnsMansion && K == ECartelStationKind::VaultDesk);
		if (bValid && FVector::Dist2D(Loc, St->GetActorLocation()) <= 950.f)
		{
			return true;
		}
	}
	return false;
}

FVector UCartelGameSubsystem::GetZoneLocation(const FString& ZoneName) const
{
	UWorld* World = CachedWorld.Get();
	ECartelStationKind TargetKind = ECartelStationKind::ApartmentBed;
	FVector Fallback(-2250.f, 0.f, 110.f);
	if (ZoneName == TEXT("Alley")) { TargetKind = ECartelStationKind::DeadDrop; Fallback = FVector(1800.f, -6400.f, 110.f); }
	else if (ZoneName == TEXT("Exchange")) { TargetKind = ECartelStationKind::StreetExchange; Fallback = FVector(-1450.f, 3200.f, 110.f); }
	else if (ZoneName == TEXT("Laundromat")) { TargetKind = ECartelStationKind::LaundromatBuySign; Fallback = FVector(1920.f, -1120.f, 110.f); }
	else if (ZoneName == TEXT("GrowHouse")) { TargetKind = ECartelStationKind::GrowHouseSign; Fallback = FVector(2960.f, 6560.f, 110.f); }
	else if (ZoneName == TEXT("Warehouse")) { TargetKind = ECartelStationKind::WarehouseSign; Fallback = FVector(-2460.f, 7120.f, 110.f); }
	else if (ZoneName == TEXT("Mansion")) { TargetKind = ECartelStationKind::MansionSign; Fallback = FVector(-2860.f, -7520.f, 110.f); }

	if (World)
	{
		TArray<AActor*> Stations;
		UGameplayStatics::GetAllActorsOfClass(World, ACartelStation::StaticClass(), Stations);
		for (AActor* A : Stations)
		{
			const ACartelStation* St = Cast<ACartelStation>(A);
			if (St && St->GetStationKind() == TargetKind)
			{
				return St->GetActorLocation() + FVector(180.f, 0.f, 108.f);
			}
		}
	}
	return Fallback;
}

bool UCartelGameSubsystem::HandleTick(float DeltaTime)
{
	if (!CachedWorld.IsValid()) return true;

	// Auto-hide expired toast
	if (Toast.bVisible && FPlatformTime::Seconds() >= Toast.ExpiresAtSeconds)
	{
		Toast.bVisible = false;
		BumpRevision();
	}

	// Day/night clock advances gently while no modal drawer is open
	if (!IsAnyDrawerOpen())
	{
		State.TimeOfDayHours += DeltaTime * 0.065; // ~1 game hour per ~15 real seconds
		if (State.TimeOfDayHours >= 24.0)
		{
			State.TimeOfDayHours -= 24.0;
			SleepNextDay();
			return true;
		}
		TimeAccumSeconds += DeltaTime;
		if (TimeAccumSeconds >= 0.4)
		{
			TimeAccumSeconds = 0.0;
			UpdateSunLighting(CachedWorld.Get());
			BumpRevision();
		}

		// Passive auto-save every 60s
		AutoSaveTimerSeconds += DeltaTime;
		if (AutoSaveTimerSeconds >= 60.0)
		{
			AutoSaveTimerSeconds = 0.0;
			SaveSlot(State.ActiveSaveSlot);
		}
	}

	return true;
}

void UCartelGameSubsystem::UpdateSunLighting(UWorld* World)
{
	if (!World) return;
	TArray<AActor*> DirLights;
	UGameplayStatics::GetAllActorsOfClass(World, ADirectionalLight::StaticClass(), DirLights);
	if (DirLights.Num() == 0) return;

	ADirectionalLight* Sun = Cast<ADirectionalLight>(DirLights[0]);
	if (!Sun || !Sun->GetLightComponent()) return;

	const double H = State.TimeOfDayHours;
	const bool bDay = (H >= 6.0 && H <= 19.5);
	const double SunProgress = (H - 6.0) / 13.5; // 0 sunrise .. 1 sunset
	const float Pitch = bDay ? -static_cast<float>(FMath::Sin(FMath::Clamp(SunProgress, 0.0, 1.0) * PI) * 62.0 + 12.0) : -32.f;

	Sun->GetLightComponent()->SetMobility(EComponentMobility::Movable);
	Sun->SetActorRotation(FRotator(Pitch, 32.f, 0.f));

	if (bDay)
	{
		const float Warmth = static_cast<float>(FMath::Abs(SunProgress - 0.5) * 2.0);
		Sun->GetLightComponent()->SetIntensity(FMath::Lerp(2.45f, 1.35f, Warmth));
		Sun->GetLightComponent()->SetLightColor(FMath::Lerp(FLinearColor(0.98f, 0.91f, 0.80f), FLinearColor(1.0f, 0.62f, 0.34f), Warmth));
	}
	else
	{
		Sun->GetLightComponent()->SetIntensity(0.42f);
		Sun->GetLightComponent()->SetLightColor(FLinearColor(0.26f, 0.38f, 0.68f));
	}
}

void UCartelGameSubsystem::ApplyCashPalletVisibility()
{
	if (!CachedWorld.IsValid()) return;
	TArray<AActor*> Stations;
	UGameplayStatics::GetAllActorsOfClass(CachedWorld.Get(), ACartelStation::StaticClass(), Stations);
	for (AActor* A : Stations)
	{
		ACartelStation* St = Cast<ACartelStation>(A);
		if (!St || St->GetStationKind() != ECartelStationKind::CashPallet) continue;
		bool bShow = false;
		if (St->Tags.Contains(FName(TEXT("CL_Cash_Laundromat"))))
		{
			bShow = State.bOwnsLaundromat && State.CashDirty >= 200;
		}
		else if (St->Tags.Contains(FName(TEXT("CL_Cash_GrowHouse"))))
		{
			bShow = State.bOwnsGrowHouse && State.CashDirty >= 200;
		}
		else if (St->Tags.Contains(FName(TEXT("CL_Cash_Warehouse"))))
		{
			bShow = State.bOwnsWarehouse && State.CashDirty >= 200;
		}
		else if (St->Tags.Contains(FName(TEXT("CL_Cash_Mansion"))))
		{
			bShow = State.bOwnsMansion && State.CashDirty >= 200;
		}
		else if (St->Tags.Contains(FName(TEXT("CL_Cash_House"))))
		{
			bShow = (State.bOwnsLaundromat || State.bOwnsGrowHouse || State.bOwnsWarehouse || State.bOwnsMansion) && State.CashDirty >= 200;
		}
		else
		{
			const FVector Loc = St->GetActorLocation();
			if (Loc.X < -200.f && Loc.Y < -600.f) bShow = State.bOwnsMansion && State.CashDirty >= 200;
			else if (Loc.X < -200.f && Loc.Y > 600.f) bShow = State.bOwnsWarehouse && State.CashDirty >= 200;
			else if (Loc.Y > 600.f) bShow = State.bOwnsGrowHouse && State.CashDirty >= 200;
			else if (Loc.X > 600.f) bShow = State.bOwnsLaundromat && State.CashDirty >= 200;
			else bShow = (State.bOwnsLaundromat || State.bOwnsGrowHouse || State.bOwnsWarehouse || State.bOwnsMansion) && State.CashDirty >= 200;
		}
		St->SetStationHidden(!bShow);
		St->UpdateCashStackScale(State.CashDirty);
	}
}

void UCartelGameSubsystem::ApplyCrewVisibility()
{
	if (!CachedWorld.IsValid()) return;
	TArray<AActor*> Npcs;
	UGameplayStatics::GetAllActorsOfClass(CachedWorld.Get(), ACartelNPC::StaticClass(), Npcs);
	for (AActor* A : Npcs)
	{
		ACartelNPC* Npc = Cast<ACartelNPC>(A);
		if (!Npc) continue;
		if (Npc->GetRole() == ECartelNpcRole::Crew)
		{
			bool bShow = false;
			if (Npc->GetDisplayName().Contains(TEXT("Kieran"))) bShow = State.bCrewLookoutHired || State.bOwnsLaundromat;
			else if (Npc->GetDisplayName().Contains(TEXT("Dante"))) bShow = State.bCrewPackerHired;
			else if (Npc->GetDisplayName().Contains(TEXT("Sasha"))) bShow = State.bCrewRunnerHired;
			Npc->SetActorHiddenInGame(!bShow);
			Npc->SetActorEnableCollision(bShow);
		}
		else if (Npc->GetRole() == ECartelNpcRole::Rival)
		{
			bool bHide = false;
			if (Npc->GetDisplayName().Contains(TEXT("Vex"))) bHide = State.bTurfAlleyOwned;
			else if (Npc->GetDisplayName().Contains(TEXT("Rico"))) bHide = State.bTurfNorthOwned;
			Npc->SetActorHiddenInGame(bHide);
			Npc->SetActorEnableCollision(!bHide);
		}
	}
}

void UCartelGameSubsystem::ApplyTurfVisuals()
{
	if (!CachedWorld.IsValid()) return;
	TArray<AActor*> Stations;
	UGameplayStatics::GetAllActorsOfClass(CachedWorld.Get(), ACartelStation::StaticClass(), Stations);
	for (AActor* A : Stations)
	{
		ACartelStation* St = Cast<ACartelStation>(A);
		if (!St || St->GetStationKind() != ECartelStationKind::TurfMarker) continue;
		const bool bAlley = St->Tags.Contains(FName(TEXT("CL_Turf_Alley")));
		St->SetTurfCaptured(bAlley ? State.bTurfAlleyOwned : State.bTurfNorthOwned);
	}
}

void UCartelGameSubsystem::ApplyUpgradeEffectsToPlayer()
{
	if (!CachedWorld.IsValid()) return;
	if (ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(CachedWorld.Get(), 0)))
	{
		const float Mult = 1.0f + static_cast<float>(FMath::Max(0, State.ShoeLevel - 1)) * 0.16f;
		Player->SetSprintBonusMultiplier(Mult);
	}
}

void UCartelGameSubsystem::SpawnDailyOrders()
{
	State.Orders.Empty();
	const TArray<FString> Names = { TEXT("Marco"), TEXT("Nadia"), TEXT("Trev") };
	const TArray<FString> Spots = { TEXT("Main Corner"), TEXT("North Sidewalk"), TEXT("Alley Entrance") };

	for (int32 i = 0; i < 3; ++i)
	{
		FCartelBuyerOrder O;
		O.OrderId = FString::Printf(TEXT("D%d-O%d"), State.Day, i + 1);
		O.BuyerName = Names[i];
		O.BagsWanted = 1 + ((State.Day + i) % 3);
		O.PayoutDirty = O.BagsWanted * (135 + FMath::Min(State.Reputation * 10, 80));
		O.SpotHint = Spots[i];
		O.PreferredStrain = static_cast<ECartelStrain>((State.Day + i) % 3);
		O.bAccepted = (i == 0);
		O.bCompleted = false;
		State.Orders.Add(O);
	}
}

void UCartelGameSubsystem::InteractWithStation(ACartelStation* Station)
{
	if (!Station) return;
	switch (Station->GetStationKind())
	{
	case ECartelStationKind::PackingTable:
		if (State.RawUnits > 0)
		{
			State.RawUnits -= 1;
			State.BaggedUnits += 1;
			State.Heat = FMath::Min(100.0, State.Heat + 1.5 * GetHeatMultiplier());
			LogActivity(FString::Printf(TEXT("Packed 1 baggie (Raw: %d, Bags: %d)."), State.RawUnits, State.BaggedUnits), ECartelToastTone::Success);
			PushToast(TEXT("Packed 1 Bag!"), FString::Printf(TEXT("Now carrying %d bag(s) (%d raw left). Walk out to a Buyer!"), State.BaggedUnits, State.RawUnits), ECartelToastTone::Success, 3.0);
		}
		else
		{
			PushToast(TEXT("Out of Raw!"), TEXT("Open Burner Phone [Tab] to order a Dead Drop, then pick it up in the Alley."), ECartelToastTone::Warning, 4.5);
		}
		break;

	case ECartelStationKind::MixingTable:
		if (GetCarriedCount() >= GetCarryCapacity())
		{
			PushToast(TEXT("Backpack Full!"), FString::Printf(TEXT("Carrying %d/%d units. Sell bags or upgrade Backpack in Phone [Tab]!"), GetCarriedCount(), GetCarryCapacity()), ECartelToastTone::Warning, 4.0);
		}
		else if (State.RawUnits > 0 && State.CuttingAgent > 0)
		{
			State.RawUnits += 1; // 1 Raw + 1 Cut -> 2 Raw (+1 net Raw)
			State.CuttingAgent -= 1;
			State.MixPurity = FMath::Clamp(State.MixPurity - 8.0, 50.0, 100.0);
			State.Heat = FMath::Min(100.0, State.Heat + 2.0 * GetHeatMultiplier());
			const int32 PurityPct = static_cast<int32>(FMath::RoundToInt(State.MixPurity));
			LogActivity(FString::Printf(TEXT("Mixed 1 Raw + 1 Cut -> 2 Raw (Purity now %d%%, Cut left: %d)."), PurityPct, State.CuttingAgent), ECartelToastTone::Success);
			PushToast(TEXT("Batch Mixed!"), FString::Printf(TEXT("+1 bonus Raw! Purity is now %d%% (low purity <72%% raises Heat on deals)."), PurityPct), ECartelToastTone::Success, 4.0);
		}
		else
		{
			PushToast(TEXT("Need Raw + Cut Agent"), TEXT("Order Cutting Agent inside your Burner Phone [Tab] to stretch your stash."), ECartelToastTone::Warning, 4.0);
		}
		break;

	case ECartelStationKind::DeadDrop:
		if (State.DeadDropReadyUnits > 0)
		{
			const int32 Space = FMath::Max(0, GetCarryCapacity() - GetCarriedCount());
			if (Space <= 0)
			{
				PushToast(TEXT("Backpack Full!"), FString::Printf(TEXT("Carrying %d/%d units. Sell bags or upgrade Backpack in Phone [Tab]!"), GetCarriedCount(), GetCarryCapacity()), ECartelToastTone::Warning, 4.5);
			}
			else
			{
				const int32 Got = FMath::Min(State.DeadDropReadyUnits, Space);
				State.RawUnits += Got;
				State.DeadDropReadyUnits -= Got;
				State.Heat = FMath::Min(100.0, State.Heat + 4.0 * GetHeatMultiplier());
				LogActivity(FString::Printf(TEXT("Picked up %d raw units from Alley Dead Drop (%d left)."), Got, State.DeadDropReadyUnits), ECartelToastTone::Success);
				PushToast(TEXT("Dead Drop Secured!"), FString::Printf(TEXT("+%d Raw collected (%d/%d pack). %d still waiting in drop."), Got, GetCarriedCount(), GetCarryCapacity(), State.DeadDropReadyUnits), ECartelToastTone::Success, 4.0);
			}
		}
		else
		{
			PushToast(TEXT("Dead Drop Empty"), TEXT("Order a new supply stash inside your Burner Phone [Tab]."), ECartelToastTone::Info, 4.0);
		}
		break;

	case ECartelStationKind::StreetExchange:
		if (State.CashDirty >= 500)
		{
			State.CashDirty -= 500;
			State.CashClean += 350;
			State.TotalCashWashed += 500;
			State.Heat = FMath::Min(100.0, State.Heat + 3.0);
			PlayCartelSfx(TEXT("wash"));
			ApplyCashPalletVisibility();
			LogActivity(TEXT("Street Exchange washed $500 dirty -> $350 clean (30% fee)."), ECartelToastTone::Success);
			PushToast(TEXT("Street Exchange Wash"), TEXT("$500 Dirty -> $350 Clean (30% fee). Buy the Laundromat at $5,000 Clean for 12%!"), ECartelToastTone::Success, 4.5);
		}
		else
		{
			PushToast(TEXT("Need $500 Dirty"), TEXT("Complete street buyer deals first to wash cash here."), ECartelToastTone::Warning, 3.5);
		}
		break;

	case ECartelStationKind::LaundromatBuySign:
	case ECartelStationKind::LaundromatCounter:
		if (!State.bOwnsLaundromat)
		{
			if (State.CashClean >= 5000)
			{
				State.CashClean -= 5000;
				State.bOwnsLaundromat = true;
				State.Reputation += 2;
				ApplyCashPalletVisibility();
				ApplyCrewVisibility();
				LogActivity(TEXT("Purchased Downtown Laundromat! Cash Pallets & Crew Lookout unlocked."), ECartelToastTone::Success);
				PushToast(TEXT("Laundromat Acquired!"), TEXT("12% wash rate unlocked! Crew Lookout & hub Cash Pallets are now active."), ECartelToastTone::Success, 6.0);
				SaveSlot(State.ActiveSaveSlot);
			}
			else
			{
				PushToast(
					TEXT("Need $5,000 Clean Cash"),
					FString::Printf(TEXT("You have %s Clean. Wash dirty cash at the Street Exchange corner!"), *FormatMoney(State.CashClean)),
					ECartelToastTone::Warning,
					4.5);
			}
		}
		else if (Station->GetStationKind() == ECartelStationKind::LaundromatCounter)
		{
			if (State.CashDirty >= 1000)
			{
				State.CashDirty -= 1000;
				State.CashClean += 880;
				State.TotalCashWashed += 1000;
				State.Heat = FMath::Max(0.0, State.Heat - 2.0);
				PlayCartelSfx(TEXT("wash"));
				ApplyCashPalletVisibility();
				LogActivity(TEXT("Laundromat washed $1,000 dirty -> $880 clean (12% fee)."), ECartelToastTone::Success);
				PushToast(TEXT("Laundromat Wash"), TEXT("$1,000 Dirty -> $880 Clean (12% fee)."), ECartelToastTone::Success, 4.0);
			}
			else
			{
				PushToast(TEXT("Need $1,000 Dirty"), TEXT("Make more street sales to feed the Laundromat registers."), ECartelToastTone::Info, 3.5);
			}
		}
		break;

	case ECartelStationKind::GrowHouseSign:
		if (!State.bOwnsGrowHouse)
		{
			if (State.CashClean >= 12000)
			{
				State.CashClean -= 12000;
				State.bOwnsGrowHouse = true;
				State.Reputation += 3;
				ApplyCashPalletVisibility();
				LogActivity(TEXT("Purchased Suburban Grow House ($12,000 Clean)! +4 Raw/day passive harvest unlocked."), ECartelToastTone::Success);
				PushToast(TEXT("Grow House Acquired!"), TEXT("Auto-harvests +4 Raw overnight every day & unlocks Grow House Cash Pallet!"), ECartelToastTone::Success, 6.0);
				SaveSlot(State.ActiveSaveSlot);
			}
			else
			{
				PushToast(
					TEXT("Need $12,000 Clean Cash"),
					FString::Printf(TEXT("You have %s Clean. Keep laundering cash at the Downtown Laundromat!"), *FormatMoney(State.CashClean)),
					ECartelToastTone::Warning,
					4.5);
			}
		}
		else
		{
			PushToast(TEXT("Suburban Grow House"), TEXT("OWNED — Auto-harvests +4 Raw overnight when you sleep."), ECartelToastTone::Info, 3.5);
		}
		break;

	case ECartelStationKind::GrowHouseRack:
		if (State.bOwnsGrowHouse)
		{
			PushToast(TEXT("Grow Rack Healthy"), TEXT("LED grow racks active! Sleep in your Apartment Bed to collect +4 Raw overnight."), ECartelToastTone::Success, 3.5);
		}
		else
		{
			PushToast(TEXT("Grow Rack Locked"), TEXT("Buy the Suburban Grow House sign out front for $12,000 Clean Cash."), ECartelToastTone::Warning, 3.5);
		}
		break;

	case ECartelStationKind::WarehouseSign:
		if (!State.bOwnsWarehouse)
		{
			if (State.CashClean >= 28000)
			{
				State.CashClean -= 28000;
				State.bOwnsWarehouse = true;
				State.Reputation += 5;
				ApplyCashPalletVisibility();
				LogActivity(TEXT("Purchased Distribution Warehouse ($28,000 Clean)! +8 Raw/day wholesale & safe hub unlocked."), ECartelToastTone::Success);
				PushToast(TEXT("Warehouse Acquired!"), TEXT("Safe Hub unlocked! Generates +8 Raw overnight & unlocks Warehouse Cash Pallet."), ECartelToastTone::Success, 6.0);
				SaveSlot(State.ActiveSaveSlot);
			}
			else
			{
				PushToast(TEXT("Need $28,000 Clean Cash"), FString::Printf(TEXT("You have %s Clean. Expand sales & wash more cash first!"), *FormatMoney(State.CashClean)), ECartelToastTone::Warning, 4.5);
			}
		}
		else
		{
			PushToast(TEXT("Distribution Warehouse"), TEXT("OWNED — Safe Hub & +8 Raw/day overnight wholesale drop."), ECartelToastTone::Info, 3.5);
		}
		break;

	case ECartelStationKind::WarehouseRack:
		if (State.bOwnsWarehouse)
		{
			PushToast(TEXT("Wholesale Racks"), TEXT("Distribution racks stocked! Overnight sleeps yield +8 Raw."), ECartelToastTone::Success, 3.5);
		}
		else
		{
			PushToast(TEXT("Warehouse Locked"), TEXT("Buy the Distribution Warehouse sign out front for $28,000 Clean."), ECartelToastTone::Warning, 3.5);
		}
		break;

	case ECartelStationKind::MansionSign:
		if (!State.bOwnsMansion)
		{
			if (State.CashClean >= 65000)
			{
				State.CashClean -= 65000;
				State.bOwnsMansion = true;
				State.bVictoryAchieved = true;
				State.Reputation += 10;
				ApplyCashPalletVisibility();
				PlayCartelSfx(TEXT("victory"));
				LogActivity(TEXT("EMPIRE COMPLETE! Purchased Fortified Hillside Mansion ($65,000 Clean)."), ECartelToastTone::Success);
				PushToast(TEXT("EMPIRE VICTORY!"), TEXT("Fortified Mansion acquired! 5% laundering, $5k/day auto-wash & safe zone unlocked."), ECartelToastTone::Success, 8.0);
				SaveSlot(State.ActiveSaveSlot);
				OpenVictoryScreen();
			}
			else
			{
				PushToast(TEXT("Need $65,000 Clean Cash"), FString::Printf(TEXT("You have %s Clean. Claim turf & run your hubs to fund the Mansion!"), *FormatMoney(State.CashClean)), ECartelToastTone::Warning, 4.5);
			}
		}
		else
		{
			PushToast(TEXT("Fortified Mansion"), TEXT("OWNED — Empire Kingpin HQ (5% wash rate & $5,000/day auto-wash)."), ECartelToastTone::Success, 4.0);
		}
		break;

	case ECartelStationKind::VaultDesk:
		if (State.bOwnsMansion)
		{
			if (State.CashDirty >= 2000)
			{
				State.CashDirty -= 2000;
				State.CashClean += 1900;
				State.TotalCashWashed += 2000;
				PlayCartelSfx(TEXT("wash"));
				ApplyCashPalletVisibility();
				LogActivity(TEXT("Mansion Vault laundered $2,000 dirty -> $1,900 clean (5% fee)."), ECartelToastTone::Success);
				PushToast(TEXT("Vault Wash (5% Fee)"), TEXT("$2,000 Dirty -> $1,900 Clean!"), ECartelToastTone::Success, 4.0);
			}
			else
			{
				PushToast(TEXT("Empire Vault Ready"), TEXT("Bring $2,000+ Dirty Cash to launder at the elite 5% rate."), ECartelToastTone::Info, 3.5);
			}
		}
		else
		{
			PushToast(TEXT("Vault Locked"), TEXT("Buy the Fortified Mansion ($65,000 Clean) to unlock the Empire Vault."), ECartelToastTone::Warning, 3.5);
		}
		break;

	case ECartelStationKind::TurfMarker:
		ClaimTurf(Station->Tags.Contains(FName(TEXT("CL_Turf_Alley"))) ? TEXT("Alley") : TEXT("North"), true);
		break;

	case ECartelStationKind::ApartmentBed:
		SleepNextDay();
		break;

	case ECartelStationKind::CashPallet:
		PushToast(TEXT("Hub Cash Stash"), FString::Printf(TEXT("%s Dirty stored inside your owned hub."), *FormatMoney(State.CashDirty)), ECartelToastTone::Info, 3.0);
		break;

	case ECartelStationKind::HidingSpot:
		if (CachedWorld.IsValid())
		{
			if (ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(CachedWorld.Get(), 0)))
			{
				const bool bNextHidden = !Player->IsHiddenInSpot();
				Player->SetHiddenInSpot(bNextHidden);
				PlayCartelSfx(TEXT("hide"));
				PushToast(
					bNextHidden ? TEXT("Hidden in Dumpster") : TEXT("Left Hiding Spot"),
					bNextHidden ? TEXT("Low profile — Police lose sight & Suspicion cools 3x faster! Press W or E to exit.") : TEXT("Back on the street."),
					ECartelToastTone::Info,
					3.5);
			}
		}
		break;
	}
	BumpRevision();
}

void UCartelGameSubsystem::InteractWithNpc(ACartelNPC* Npc)
{
	if (!Npc) return;
	if (Npc->GetRole() == ECartelNpcRole::Buyer)
	{
		const int32 Idx = Npc->GetOrderIndex();
		if (Idx >= 0 && State.Orders.IsValidIndex(Idx))
		{
			FCartelBuyerOrder& O = State.Orders[Idx];
			if (O.bCompleted)
			{
				PushToast(TEXT("Already Supplied"), FString::Printf(TEXT("%s is set for today. Sleep in your bed for fresh orders."), *Npc->GetDisplayName()), ECartelToastTone::Info, 3.5);
				return;
			}
			if (State.BaggedUnits < O.BagsWanted)
			{
				PushToast(
					TEXT("Not Enough Bags!"),
					FString::Printf(TEXT("%s wants %d bag(s), you carry %d. Pack more at your Apartment table!"), *Npc->GetDisplayName(), O.BagsWanted, State.BaggedUnits),
					ECartelToastTone::Warning,
					4.5);
				return;
			}
			PendingDealOrderIndex = Idx;
			PendingDealBuyerName = Npc->GetDisplayName();
			PendingDealNpc = Npc;
			bDealOpen = true;
			bHelpOpen = false;
			bDevOpen = false;
			bPhoneOpen = false;
			bSettingsOpen = false;
			bVictoryOpen = false;
			SyncPlayerInputMode();
		}
		else if (State.BaggedUnits >= 1)
		{
			const double PurityMult = (State.MixPurity >= 85.0) ? 1.15 : (State.MixPurity >= 72.0 ? 1.0 : 0.85);
			const int32 FinalPayout = static_cast<int32>(FMath::RoundToInt(145.0 * PurityMult));
			State.BaggedUnits -= 1;
			State.CashDirty += FinalPayout;
			State.TotalDirtyEarned += FinalPayout;
			State.CompletedDeals += 1;
			State.Heat = FMath::Min(100.0, State.Heat + (State.MixPurity < 72.0 ? 6.5 : 4.0) * GetHeatMultiplier());
			Npc->TriggerDealAnimation();
			PlayCartelSfx(TEXT("deal"));
			ApplyCashPalletVisibility();
			PushToast(TEXT("Quick Sale!"), FString::Printf(TEXT("Sold 1 bag for +%s Dirty."), *FormatMoney(FinalPayout)), ECartelToastTone::Success, 3.5);
		}
		BumpRevision();
	}
	else if (Npc->GetRole() == ECartelNpcRole::Dealer)
	{
		const int32 RawCost = 60;
		const int32 Space = FMath::Max(0, GetCarryCapacity() - GetCarriedCount());
		if (Space <= 0)
		{
			PushToast(TEXT("Pack Full!"), FString::Printf(TEXT("Carrying %d/%d units. Sell bags before buying more Raw."), GetCarriedCount(), GetCarryCapacity()), ECartelToastTone::Warning, 4.0);
			return;
		}
		if (State.CashClean < RawCost && State.CashDirty < RawCost)
		{
			PushToast(TEXT("Need $60 Cash"), TEXT("Rob pedestrians [E] on the street to earn starter cash first!"), ECartelToastTone::Warning, 4.0);
			return;
		}
		if (State.CashClean >= RawCost) State.CashClean -= RawCost;
		else State.CashDirty -= RawCost;

		const int32 Got = FMath::Min(2, Space);
		State.RawUnits += Got;
		State.Heat = FMath::Min(100.0, State.Heat + 2.0 * GetHeatMultiplier());
		Npc->TriggerDealAnimation();
		PlayCartelSfx(TEXT("deal"));
		LogActivity(FString::Printf(TEXT("Bought +%d Raw from %s for $%d."), Got, *Npc->GetDisplayName(), RawCost), ECartelToastTone::Success);
		PushToast(TEXT("Stash Bought!"), FString::Printf(TEXT("+%d Raw from %s! Pack it at your table [E] or sell to pedestrians."), Got, *Npc->GetDisplayName()), ECartelToastTone::Success, 4.5);
		BumpRevision();
	}
	else if (Npc->GetRole() == ECartelNpcRole::Pedestrian)
	{
		if (State.BaggedUnits >= 1)
		{
			// Street sale to any pedestrian
			const double PurityMult = (State.MixPurity >= 85.0) ? 1.15 : (State.MixPurity >= 72.0 ? 1.0 : 0.85);
			const double CharismaMult = 1.0 + FMath::Min(State.CharismaStat - 10, 40) * 0.015;
			const int32 FinalPayout = static_cast<int32>(FMath::RoundToInt(FMath::FRandRange(125.0, 175.0) * PurityMult * CharismaMult));
			State.BaggedUnits -= 1;
			State.CashDirty += FinalPayout;
			State.TotalDirtyEarned += FinalPayout;
			State.CompletedDeals += 1;
			State.CharismaStat = FMath::Min(100, State.CharismaStat + 1);
			State.Reputation += 1;
			State.Heat = FMath::Min(100.0, State.Heat + 4.5 * GetHeatMultiplier());
			Npc->TriggerDealAnimation();
			PlayCartelSfx(TEXT("deal"));
			ApplyCashPalletVisibility();
			LogActivity(FString::Printf(TEXT("Sold 1 bag to %s for %s Dirty."), *Npc->GetDisplayName(), *FormatMoney(FinalPayout)), ECartelToastTone::Success);
			PushToast(TEXT("Street Sale!"), FString::Printf(TEXT("Sold 1 bag to %s for +%s Dirty (Charisma %d)."), *Npc->GetDisplayName(), *FormatMoney(FinalPayout), State.CharismaStat), ECartelToastTone::Success, 4.0);
		}
		else
		{
			// Rob pedestrian for random clean starter cash based on stats
			const int32 SuccessChance = FMath::Clamp(58 + (State.StealthStat - 10) * 2 + (State.CombatStat - 10) + State.WeaponTier * 6 + (State.bHasBodyguard ? 10 : 0), 40, 96);
			const int32 Roll = FMath::RandRange(1, 100);
			if (Roll <= SuccessChance)
			{
				const int32 Loot = FMath::RandRange(20, 165);
				State.CashClean += Loot;
				State.PedestriansRobbed += 1;
				State.StealthStat = FMath::Min(100, State.StealthStat + 1);
				State.Heat = FMath::Min(100.0, State.Heat + 6.5 * GetHeatMultiplier());
				State.Suspicion = FMath::Min(100.0, State.Suspicion + 18.0);
				PlayCartelSfx(TEXT("deal"));
				LogActivity(FString::Printf(TEXT("Robbed %s for %s Clean cash (Stealth %d)."), *Npc->GetDisplayName(), *FormatMoney(Loot), State.StealthStat), ECartelToastTone::Warning);
				PushToast(TEXT("Clean Cash Snatched!"), FString::Printf(TEXT("+%s Clean from %s! (%d%% odds) Visit Trey (Dealer) at $60+ to buy Raw."), *FormatMoney(Loot), *Npc->GetDisplayName(), SuccessChance), ECartelToastTone::Success, 4.5);
			}
			else
			{
				const int32 Loss = FMath::Min(State.CashClean, FMath::RandRange(10, 35));
				State.CashClean -= Loss;
				State.CombatStat = FMath::Min(100, State.CombatStat + 1);
				State.Heat = FMath::Min(100.0, State.Heat + 10.0 * GetHeatMultiplier());
				State.Suspicion = FMath::Min(100.0, State.Suspicion + 32.0);
				PlayCartelSfx(TEXT("fail"));
				LogActivity(FString::Printf(TEXT("Robbery on %s failed! Lost $%d and drew attention."), *Npc->GetDisplayName(), Loss), ECartelToastTone::Error);
				PushToast(TEXT("Target Fought Back!"), FString::Printf(TEXT("Missed! Lost $%d & raised Suspicion (Combat +1)."), Loss), ECartelToastTone::Error, 4.5);
			}
		}
		BumpRevision();
	}
	else if (Npc->GetRole() == ECartelNpcRole::Crew)
	{
		PushToast(FString::Printf(TEXT("%s"), *Npc->GetDisplayName()), TEXT("On duty! Working your empire operations overnight."), ECartelToastTone::Info, 3.5);
	}
	else if (Npc->GetRole() == ECartelNpcRole::Rival)
	{
		const bool bAlley = Npc->GetDisplayName().Contains(TEXT("Vex"));
		const int32 PlayerPower = State.CombatStat + State.WeaponTier * 8 + State.SecurityLevel * 5 + (State.bHasBodyguard ? 12 : 0) + (State.bCrewRunnerHired ? 4 : 0);
		const int32 RivalPower = bAlley ? 22 : 34;
		if (PlayerPower >= RivalPower)
		{
			State.CombatStat = FMath::Min(100, State.CombatStat + 2);
			ClaimTurf(bAlley ? TEXT("Alley") : TEXT("North"), false);
		}
		else
		{
			State.CombatStat = FMath::Min(100, State.CombatStat + 1);
			State.Heat = FMath::Min(100.0, State.Heat + 10.0 * GetHeatMultiplier());
			State.CashDirty = FMath::Max(0, State.CashDirty - 150);
			PlayCartelSfx(TEXT("fail"));
			PushToast(TEXT("Rival Clash Lost!"), FString::Printf(TEXT("Power %d vs %s (%d). Train Combat/Weapons or bribe Turf!"), PlayerPower, *Npc->GetDisplayName(), RivalPower), ECartelToastTone::Error, 5.0);
			BumpRevision();
		}
	}
}

void UCartelGameSubsystem::OrderRawToDeadDrop(int32 Units, int32 CostClean)
{
	if (State.CashClean < CostClean)
	{
		PushToast(TEXT("Insufficient Clean Cash"), FString::Printf(TEXT("Need %s Clean cash (have %s)."), *FormatMoney(CostClean), *FormatMoney(State.CashClean)), ECartelToastTone::Warning, 4.0);
		return;
	}
	State.CashClean -= CostClean;
	State.DeadDropReadyUnits += Units;
	State.Heat = FMath::Min(100.0, State.Heat + 3.0);
	LogActivity(FString::Printf(TEXT("Ordered %d Raw to Alley Dead Drop (%s Clean)."), Units, *FormatMoney(CostClean)), ECartelToastTone::Success);
	PushToast(TEXT("Dead Drop Ordered!"), FString::Printf(TEXT("+%d Raw waiting at the Alley Dead Drop behind the building."), Units), ECartelToastTone::Success, 4.5);
	BumpRevision();
}

void UCartelGameSubsystem::OrderCuttingAgent(int32 Units, int32 CostClean)
{
	if (State.CashClean < CostClean)
	{
		PushToast(TEXT("Insufficient Clean Cash"), FString::Printf(TEXT("Need %s Clean cash (have %s)."), *FormatMoney(CostClean), *FormatMoney(State.CashClean)), ECartelToastTone::Warning, 4.0);
		return;
	}
	State.CashClean -= CostClean;
	State.CuttingAgent += Units;
	LogActivity(FString::Printf(TEXT("Ordered +%d Cutting Agent (%s Clean). Use Mixing Table inside Apartment."), Units, *FormatMoney(CostClean)), ECartelToastTone::Success);
	PushToast(TEXT("Cutting Agent Ready!"), FString::Printf(TEXT("+%d Cut added. Walk to your Mixing Table [E] to stretch Raw stash."), Units), ECartelToastTone::Success, 4.0);
	BumpRevision();
}

void UCartelGameSubsystem::SetBatchStrain(ECartelStrain NewStrain)
{
	if (State.ActiveStrain == NewStrain)
	{
		PushToast(TEXT("Strain Active"), FString::Printf(TEXT("Batch is already %s."), *GetStrainLabel(NewStrain)), ECartelToastTone::Info, 2.5);
		return;
	}
	const int32 CutCost = (NewStrain == ECartelStrain::MidnightGold) ? 2 : (NewStrain == ECartelStrain::SilverHaze ? 1 : 0);
	if (State.CuttingAgent < CutCost)
	{
		PushToast(TEXT("Need Cutting Agent"), FString::Printf(TEXT("Infusing %s requires %d Cut Agent (buy in Phone [Tab])."), *GetStrainLabel(NewStrain), CutCost), ECartelToastTone::Warning, 4.0);
		return;
	}
	State.CuttingAgent -= CutCost;
	State.ActiveStrain = NewStrain;
	if (NewStrain == ECartelStrain::SilverHaze) State.MixPurity = FMath::Clamp(State.MixPurity + 4.0, 50.0, 100.0);
	if (NewStrain == ECartelStrain::MidnightGold) State.MixPurity = FMath::Clamp(State.MixPurity + 8.0, 50.0, 100.0);
	PlayCartelSfx(TEXT("mix"));
	LogActivity(FString::Printf(TEXT("Infused batch strain -> %s (Purity %d%%)."), *GetStrainLabel(NewStrain), static_cast<int32>(FMath::RoundToInt(State.MixPurity))), ECartelToastTone::Success);
	PushToast(TEXT("Strain Infused!"), FString::Printf(TEXT("Now selling %s (%d%% purity). Match buyer preferences for +15%%!"), *GetStrainLabel(NewStrain), static_cast<int32>(FMath::RoundToInt(State.MixPurity))), ECartelToastTone::Success, 4.0);
	BumpRevision();
}

void UCartelGameSubsystem::ResolveDealOffer(int32 OfferTier)
{
	if (!bDealOpen || !State.Orders.IsValidIndex(PendingDealOrderIndex))
	{
		CloseAllDrawers();
		return;
	}
	FCartelBuyerOrder& O = State.Orders[PendingDealOrderIndex];
	if (O.bCompleted || State.BaggedUnits < O.BagsWanted)
	{
		CloseAllDrawers();
		return;
	}

	const int32 Loyalty = GetBuyerLoyalty(O.BuyerName);
	const bool bMatchedStrain = (State.ActiveStrain == O.PreferredStrain);
	const double StrainMult = (State.ActiveStrain == ECartelStrain::MidnightGold) ? 1.45 : (State.ActiveStrain == ECartelStrain::SilverHaze ? 1.22 : 1.0);
	const double PrefMult = bMatchedStrain ? 1.15 : 1.0;
	const double LoyaltyMult = 1.0 + FMath::Min(Loyalty, 8) * 0.04;
	const double PurityMult = (State.MixPurity >= 85.0) ? 1.15 : (State.MixPurity >= 72.0 ? 1.0 : 0.85);
	const double OfferMult = (OfferTier == 2) ? 1.30 : (OfferTier == 1 ? 1.15 : 1.0);

	// Acceptance probability rises with Loyalty, Purity, and matching preferred strain
	int32 AcceptChance = 100;
	if (OfferTier == 1) AcceptChance = FMath::Clamp(58 + Loyalty * 6 + (bMatchedStrain ? 18 : 0) + (State.MixPurity >= 85.0 ? 12 : 0), 30, 96);
	if (OfferTier == 2) AcceptChance = FMath::Clamp(32 + Loyalty * 6 + (bMatchedStrain ? 20 : 0) + (State.MixPurity >= 85.0 ? 10 : 0), 15, 86);
	const int32 Roll = FMath::RandRange(1, 100);

	if (Roll <= AcceptChance)
	{
		const int32 FinalPayout = static_cast<int32>(FMath::RoundToInt(static_cast<double>(O.PayoutDirty) * StrainMult * PrefMult * LoyaltyMult * PurityMult * OfferMult));
		const double HeatGain = ((State.MixPurity < 72.0) ? 8.0 : 5.5) * GetHeatMultiplier();
		State.BaggedUnits -= O.BagsWanted;
		State.CashDirty += FinalPayout;
		State.TotalDirtyEarned += FinalPayout;
		State.CompletedDeals += 1;
		State.Reputation += 1;
		State.Heat = FMath::Min(100.0, State.Heat + HeatGain);
		const int32 PurityPct = static_cast<int32>(FMath::RoundToInt(State.MixPurity));
		State.BestPuritySold = FMath::Max(State.BestPuritySold, PurityPct);
		AddBuyerLoyalty(O.BuyerName, bMatchedStrain ? 2 : 1);
		O.bAccepted = true;
		O.bCompleted = true;
		if (PendingDealNpc.IsValid()) PendingDealNpc->TriggerDealAnimation();
		PlayCartelSfx(TEXT("deal"));
		ApplyCashPalletVisibility();
		LogActivity(FString::Printf(TEXT("Sold %d %s bag(s) to %s for %s Dirty (%d%% purity%s)."), O.BagsWanted, *GetStrainLabel(State.ActiveStrain), *O.BuyerName, *FormatMoney(FinalPayout), PurityPct, bMatchedStrain ? TEXT(", PREFERRED!") : TEXT("")), ECartelToastTone::Success);
		PushToast(TEXT("Deal Accepted!"), FString::Printf(TEXT("+%s Dirty from %s! Loyalty Lv%d%s"), *FormatMoney(FinalPayout), *O.BuyerName, GetBuyerLoyalty(O.BuyerName), bMatchedStrain ? TEXT(" (Strain Bonus +15%!)") : TEXT("")), ECartelToastTone::Success, 4.5);
	}
	else
	{
		AddBuyerLoyalty(O.BuyerName, -1);
		State.Heat = FMath::Min(100.0, State.Heat + 4.5 * GetHeatMultiplier());
		PlayCartelSfx(TEXT("fail"));
		LogActivity(FString::Printf(TEXT("%s rejected your +%d%% counter-offer (rolled %d vs %d%%)."), *O.BuyerName, OfferTier == 2 ? 30 : 15, Roll, AcceptChance), ECartelToastTone::Warning);
		PushToast(TEXT("Offer Rejected!"), FString::Printf(TEXT("%s walked back (chance was %d%%). Try Fair Offer or match %s!"), *O.BuyerName, AcceptChance, *GetStrainLabel(O.PreferredStrain)), ECartelToastTone::Warning, 4.5);
	}

	bDealOpen = false;
	PendingDealOrderIndex = -1;
	PendingDealNpc.Reset();
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::PlayCartelSfx(const FString& HookName)
{
	if (!CachedWorld.IsValid()) return;
	// Optional drop-in hook: place custom WAVs in /Game/CartelLife/Audio/S_<HookName> to override.
	const FString CustomPath = FString::Printf(TEXT("/Game/CartelLife/Audio/S_%s.S_%s"), *HookName, *HookName);
	USoundBase* Sound = LoadObject<USoundBase>(nullptr, *CustomPath);
	if (Sound)
	{
		UGameplayStatics::PlaySound2D(CachedWorld.Get(), Sound, 0.7f);
	}
}

void UCartelGameSubsystem::HireCrewMember(const FString& RoleKey)
{
	if (RoleKey == TEXT("Lookout"))
	{
		if (State.bCrewLookoutHired) { PushToast(TEXT("Already Hired"), TEXT("Kieran (Lookout) is already on patrol."), ECartelToastTone::Info, 2.5); return; }
		if (State.CashClean < 1500) { PushToast(TEXT("Need $1,500 Clean"), TEXT("Wash more cash to hire Kieran (Lookout)."), ECartelToastTone::Warning, 3.5); return; }
		State.CashClean -= 1500;
		State.bCrewLookoutHired = true;
		LogActivity(TEXT("Hired Kieran (Lookout) — -28% Police Suspicion build speed."), ECartelToastTone::Success);
		PushToast(TEXT("Crew Hired!"), TEXT("Kieran (Lookout) cuts police suspicion rate by 28%!"), ECartelToastTone::Success, 4.0);
	}
	else if (RoleKey == TEXT("Packer"))
	{
		if (State.bCrewPackerHired) { PushToast(TEXT("Already Hired"), TEXT("Dante (Packer) is already on duty."), ECartelToastTone::Info, 2.5); return; }
		if (State.CashClean < 2500) { PushToast(TEXT("Need $2,500 Clean"), TEXT("Wash more cash to hire Dante (Packer)."), ECartelToastTone::Warning, 3.5); return; }
		State.CashClean -= 2500;
		State.bCrewPackerHired = true;
		LogActivity(TEXT("Hired Dante (Packer) — auto-packs up to 4 Raw -> Bags overnight."), ECartelToastTone::Success);
		PushToast(TEXT("Crew Hired!"), TEXT("Dante (Packer) auto-packs up to 4 Raw into Bags every night!"), ECartelToastTone::Success, 4.0);
	}
	else if (RoleKey == TEXT("Runner"))
	{
		if (State.bCrewRunnerHired) { PushToast(TEXT("Already Hired"), TEXT("Sasha (Runner) is already running corners."), ECartelToastTone::Info, 2.5); return; }
		if (State.CashClean < 4000) { PushToast(TEXT("Need $4,000 Clean"), TEXT("Wash more cash to hire Sasha (Runner)."), ECartelToastTone::Warning, 3.5); return; }
		State.CashClean -= 4000;
		State.bCrewRunnerHired = true;
		LogActivity(TEXT("Hired Sasha (Runner) — sells up to 3 Bags automatically overnight."), ECartelToastTone::Success);
		PushToast(TEXT("Crew Hired!"), TEXT("Sasha (Runner) moves up to 3 Bags every night automatically!"), ECartelToastTone::Success, 4.0);
	}
	ApplyCrewVisibility();
	BumpRevision();
}

void UCartelGameSubsystem::BuyUpgrade(const FString& UpgradeKey)
{
	if (UpgradeKey == TEXT("Backpack"))
	{
		if (State.BackpackLevel >= 3) { PushToast(TEXT("Maxed"), TEXT("Backpack is already Level 3 (48 cap)."), ECartelToastTone::Info, 2.5); return; }
		const int32 Cost = State.BackpackLevel == 1 ? 1200 : 3000;
		if (State.CashClean < Cost) { PushToast(TEXT("Need Clean Cash"), FString::Printf(TEXT("Backpack upgrade costs %s Clean."), *FormatMoney(Cost)), ECartelToastTone::Warning, 3.5); return; }
		State.CashClean -= Cost;
		State.BackpackLevel += 1;
		PushToast(TEXT("Backpack Upgraded!"), FString::Printf(TEXT("Level %d — carry capacity is now %d units!"), State.BackpackLevel, GetCarryCapacity()), ECartelToastTone::Success, 4.0);
	}
	else if (UpgradeKey == TEXT("Shoes"))
	{
		if (State.ShoeLevel >= 3) { PushToast(TEXT("Maxed"), TEXT("Running Shoes already Level 3."), ECartelToastTone::Info, 2.5); return; }
		const int32 Cost = State.ShoeLevel == 1 ? 900 : 2200;
		if (State.CashClean < Cost) { PushToast(TEXT("Need Clean Cash"), FString::Printf(TEXT("Running Shoes cost %s Clean."), *FormatMoney(Cost)), ECartelToastTone::Warning, 3.5); return; }
		State.CashClean -= Cost;
		State.ShoeLevel += 1;
		ApplyUpgradeEffectsToPlayer();
		PushToast(TEXT("Shoes Upgraded!"), FString::Printf(TEXT("Level %d — Sprint speed boosted!"), State.ShoeLevel), ECartelToastTone::Success, 4.0);
	}
	else if (UpgradeKey == TEXT("Scrambler"))
	{
		if (State.ScramblerLevel >= 3) { PushToast(TEXT("Maxed"), TEXT("Burner Scrambler already Level 3."), ECartelToastTone::Info, 2.5); return; }
		const int32 Cost = State.ScramblerLevel == 1 ? 1400 : 3200;
		if (State.CashClean < Cost) { PushToast(TEXT("Need Clean Cash"), FString::Printf(TEXT("Scrambler costs %s Clean."), *FormatMoney(Cost)), ECartelToastTone::Warning, 3.5); return; }
		State.CashClean -= Cost;
		State.ScramblerLevel += 1;
		PushToast(TEXT("Scrambler Upgraded!"), FString::Printf(TEXT("Level %d — Heat gain now %d%%."), State.ScramblerLevel, static_cast<int32>(FMath::RoundToInt(GetHeatMultiplier() * 100.0))), ECartelToastTone::Success, 4.0);
	}
	else if (UpgradeKey == TEXT("Security"))
	{
		if (State.SecurityLevel >= 3) { PushToast(TEXT("Maxed"), TEXT("Security/Sidearm already Level 3."), ECartelToastTone::Info, 2.5); return; }
		const int32 Cost = State.SecurityLevel == 1 ? 1800 : 4000;
		if (State.CashClean < Cost) { PushToast(TEXT("Need Clean Cash"), FString::Printf(TEXT("Security costs %s Clean."), *FormatMoney(Cost)), ECartelToastTone::Warning, 3.5); return; }
		State.CashClean -= Cost;
		State.SecurityLevel += 1;
		PushToast(TEXT("Security Upgraded!"), FString::Printf(TEXT("Level %d — Better Turf War odds & smaller bust fines!"), State.SecurityLevel), ECartelToastTone::Success, 4.0);
	}
	BumpRevision();
}

void UCartelGameSubsystem::ClaimTurf(const FString& TurfKey, bool bBribe)
{
	const bool bAlley = (TurfKey == TEXT("Alley"));
	bool& bOwned = bAlley ? State.bTurfAlleyOwned : State.bTurfNorthOwned;
	const FString Name = bAlley ? TEXT("Alley Turf (Redline)") : TEXT("North Block (Iron Jackals)");
	const int32 BribeCost = bAlley ? 2000 : 3500;

	if (bOwned)
	{
		PushToast(Name, TEXT("Already under your control! Collects +$350 Dirty every morning."), ECartelToastTone::Info, 3.0);
		return;
	}

	if (bBribe)
	{
		if (State.CashDirty < BribeCost)
		{
			PushToast(TEXT("Need Dirty Cash"), FString::Printf(TEXT("Buying out %s costs %s Dirty."), *Name, *FormatMoney(BribeCost)), ECartelToastTone::Warning, 4.0);
			return;
		}
		State.CashDirty -= BribeCost;
		bOwned = true;
		State.Reputation += 2;
		ApplyCashPalletVisibility();
		ApplyCrewVisibility();
		ApplyTurfVisuals();
		LogActivity(FString::Printf(TEXT("Bought out %s for %s Dirty (+$350/day tribute)."), *Name, *FormatMoney(BribeCost)), ECartelToastTone::Success);
		PushToast(TEXT("Turf Claimed!"), FString::Printf(TEXT("%s is now yours! +$350 Dirty every morning."), *Name), ECartelToastTone::Success, 5.0);
	}
	else
	{
		const int32 Power = State.Reputation + State.SecurityLevel * 3 + (State.bCrewLookoutHired ? 2 : 0) + (State.bCrewRunnerHired ? 2 : 0);
		const int32 Needed = bAlley ? 8 : 13;
		if (Power >= Needed)
		{
			bOwned = true;
			State.Reputation += 3;
			State.Heat = FMath::Min(100.0, State.Heat + 14.0 * GetHeatMultiplier());
			ApplyCrewVisibility();
			ApplyTurfVisuals();
			LogActivity(FString::Printf(TEXT("Won Turf War for %s! Rival crew pushed off the block."), *Name), ECartelToastTone::Success);
			PushToast(TEXT("TURF WON!"), FString::Printf(TEXT("Rivals fled %s! +$350 Dirty tribute every morning."), *Name), ECartelToastTone::Success, 5.5);
		}
		else
		{
			State.Heat = FMath::Min(100.0, State.Heat + 10.0 * GetHeatMultiplier());
			State.CashDirty = FMath::Max(0, State.CashDirty - 250);
			PushToast(TEXT("Turf Push Repelled!"), FString::Printf(TEXT("Need higher power (%d/%d). Upgrade Security or hire Crew in Phone [Tab], or bribe for %s."), Power, Needed, *FormatMoney(BribeCost)), ECartelToastTone::Error, 5.5);
		}
	}
	BumpRevision();
}

void UCartelGameSubsystem::AcceptOrder(int32 OrderIndex)
{
	if (!State.Orders.IsValidIndex(OrderIndex)) return;
	State.Orders[OrderIndex].bAccepted = true;
	PushToast(TEXT("Order Accepted"), FString::Printf(TEXT("Deliver %d bag(s) to %s (%s)."), State.Orders[OrderIndex].BagsWanted, *State.Orders[OrderIndex].BuyerName, *State.Orders[OrderIndex].SpotHint), ECartelToastTone::Info, 4.0);
	BumpRevision();
}

void UCartelGameSubsystem::SleepNextDay()
{
	State.Day += 1;
	State.TimeOfDayHours = 8.0;
	State.Suspicion = 0.0;
	State.Heat = FMath::Max(0.0, State.Heat - 18.0);
	State.DeadDropReadyUnits += 2; // Daily supplier starter sample so player never soft-locks

	// Automatic overnight wash at owned Laundromat / Mansion (5% elite fee!)
	int32 AutoWashed = 0;
	if (State.bOwnsMansion && State.CashDirty >= 500)
	{
		AutoWashed = FMath::Min(State.CashDirty, 5000);
		const int32 CleanOut = static_cast<int32>(FMath::RoundToInt(static_cast<double>(AutoWashed) * 0.95));
		State.CashDirty -= AutoWashed;
		State.CashClean += CleanOut;
		State.TotalCashWashed += AutoWashed;
	}
	else if (State.bOwnsLaundromat && State.CashDirty >= 500)
	{
		AutoWashed = FMath::Min(State.CashDirty, 1500);
		const int32 CleanOut = static_cast<int32>(FMath::RoundToInt(static_cast<double>(AutoWashed) * 0.88));
		State.CashDirty -= AutoWashed;
		State.CashClean += CleanOut;
		State.TotalCashWashed += AutoWashed;
	}

	// Passive Grow House & Warehouse supply overnight
	int32 GrowHarvest = 0;
	if (State.bOwnsGrowHouse)
	{
		GrowHarvest += 4;
		State.RawUnits += 4;
		State.MixPurity = FMath::Clamp(State.MixPurity + 3.0, 50.0, 95.0);
	}
	if (State.bOwnsWarehouse)
	{
		GrowHarvest += 8;
		State.RawUnits += 8;
	}

	// Active Crew overnight automation
	int32 CrewPacked = 0;
	if (State.bCrewPackerHired && State.RawUnits > 0)
	{
		CrewPacked = FMath::Min(4, State.RawUnits);
		State.RawUnits -= CrewPacked;
		State.BaggedUnits += CrewPacked;
	}
	int32 CrewSoldDirty = 0;
	if (State.bCrewRunnerHired && State.BaggedUnits > 0)
	{
		const int32 Sold = FMath::Min(3, State.BaggedUnits);
		State.BaggedUnits -= Sold;
		CrewSoldDirty = Sold * 165;
		State.CashDirty += CrewSoldDirty;
		State.TotalDirtyEarned += CrewSoldDirty;
		State.CompletedDeals += Sold;
	}

	// Turf daily tribute
	int32 TurfIncome = 0;
	if (State.bTurfAlleyOwned) TurfIncome += 350;
	if (State.bTurfNorthOwned) TurfIncome += 350;
	State.CashDirty += TurfIncome;
	State.TotalDirtyEarned += TurfIncome;

	SpawnDailyOrders();
	ApplyCashPalletVisibility();
	if (CachedWorld.IsValid()) UpdateSunLighting(CachedWorld.Get());
	SaveSlot(State.ActiveSaveSlot);

	FString Msg = FString::Printf(TEXT("Day %d! Heat cooled, +2 Drop raw."), State.Day);
	if (AutoWashed > 0) Msg += FString::Printf(TEXT(" Washed %s."), *FormatMoney(AutoWashed));
	if (GrowHarvest > 0) Msg += FString::Printf(TEXT(" Harvest +%d Raw."), GrowHarvest);
	if (CrewPacked > 0) Msg += FString::Printf(TEXT(" Dante packed %d."), CrewPacked);
	if (CrewSoldDirty > 0) Msg += FString::Printf(TEXT(" Sasha earned %s."), *FormatMoney(CrewSoldDirty));
	if (TurfIncome > 0) Msg += FString::Printf(TEXT(" Turf +%s."), *FormatMoney(TurfIncome));
	LogActivity(Msg, ECartelToastTone::Success);
	PushToast(FString::Printf(TEXT("Day %d — 08:00"), State.Day), Msg, ECartelToastTone::Success, 6.0);
	BumpRevision();
}

void UCartelGameSubsystem::AddSuspicion(double Delta)
{
	const double Prev = State.Suspicion;
	State.Suspicion = FMath::Clamp(State.Suspicion + Delta, 0.0, 100.0);
	if (FMath::Abs(State.Suspicion - Prev) > 0.5)
	{
		BumpRevision();
	}
}

void UCartelGameSubsystem::HandlePlayerBusted()
{
	const int32 BaseFine = FMath::Min(State.CashDirty / 2, 1000);
	const double FineMult = FMath::Max(0.4, 1.0 - (State.SecurityLevel - 1) * 0.25);
	const int32 Fine = static_cast<int32>(FMath::RoundToInt(static_cast<double>(BaseFine) * FineMult));
	State.CashDirty = FMath::Max(0, State.CashDirty - Fine);
	const int32 Confiscated = State.BaggedUnits;
	State.BaggedUnits = 0;
	State.Suspicion = 0.0;
	State.Heat = FMath::Max(10.0, State.Heat - 25.0);
	State.TimesBusted += 1;

	if (CachedWorld.IsValid())
	{
		if (ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(CachedWorld.Get(), 0)))
		{
			Player->SetActorLocation(GetZoneLocation(TEXT("Apartment")));
		}
		TArray<AActor*> Npcs;
		UGameplayStatics::GetAllActorsOfClass(CachedWorld.Get(), ACartelNPC::StaticClass(), Npcs);
		for (AActor* A : Npcs)
		{
			if (ACartelNPC* Npc = Cast<ACartelNPC>(A))
			{
				if (Npc->GetRole() == ECartelNpcRole::Police) Npc->ResetToPatrol();
			}
		}
	}

	ApplyCashPalletVisibility();
	const FString Msg = FString::Printf(TEXT("Police seized %d bag(s) & fined %s Dirty. Back at your Apartment."), Confiscated, *FormatMoney(Fine));
	LogActivity(Msg, ECartelToastTone::Error);
	PushToast(TEXT("BUSTED!"), Msg, ECartelToastTone::Error, 6.5);
	SaveSlot(State.ActiveSaveSlot);
	BumpRevision();
}

void UCartelGameSubsystem::ToggleHelp()
{
	const bool bNext = !bHelpOpen;
	bHelpOpen = bNext;
	if (bNext) { bDevOpen = false; bPhoneOpen = false; bSettingsOpen = false; bDealOpen = false; bVictoryOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::ToggleDevPanel()
{
	const bool bNext = !bDevOpen;
	bDevOpen = bNext;
	if (bNext) { bHelpOpen = false; bPhoneOpen = false; bSettingsOpen = false; bDealOpen = false; bVictoryOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::TogglePhone()
{
	const bool bNext = !bPhoneOpen;
	bPhoneOpen = bNext;
	if (bNext) { bHelpOpen = false; bDevOpen = false; bSettingsOpen = false; bDealOpen = false; bVictoryOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::ToggleSettings()
{
	const bool bNext = !bSettingsOpen;
	bSettingsOpen = bNext;
	if (bNext) { bHelpOpen = false; bDevOpen = false; bPhoneOpen = false; bDealOpen = false; bVictoryOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::OpenVictoryScreen()
{
	bVictoryOpen = true;
	bHelpOpen = false;
	bDevOpen = false;
	bPhoneOpen = false;
	bSettingsOpen = false;
	bDealOpen = false;
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::ContinueSandbox()
{
	bVictoryOpen = false;
	SyncPlayerInputMode();
	PushToast(TEXT("Sandbox Mode Active"), TEXT("Keep expanding, washing cash, and chasing max loyalty!"), ECartelToastTone::Info, 3.5);
	BumpRevision();
}

void UCartelGameSubsystem::SetPhoneTab(int32 TabIndex)
{
	PhoneTabIndex = FMath::Clamp(TabIndex, 0, 2);
	BumpRevision();
}

void UCartelGameSubsystem::CloseAllDrawers()
{
	bHelpOpen = false;
	bDevOpen = false;
	bPhoneOpen = false;
	bSettingsOpen = false;
	bDealOpen = false;
	bVictoryOpen = false;
	PendingDealOrderIndex = -1;
	PendingDealNpc.Reset();
	SyncPlayerInputMode();
	BumpRevision();
}

// ============================================================================
// Graphics & Display Settings (UGameUserSettings — saved across launches)
// ============================================================================

void UCartelGameSubsystem::ApplyGraphicsQualityPreset(int32 Level)
{
	if (!GEngine) return;
	if (UGameUserSettings* GUS = GEngine->GetGameUserSettings())
	{
		const int32 Clamped = FMath::Clamp(Level, 0, 3);
		GUS->SetOverallScalabilityLevel(Clamped);
		GUS->ApplySettings(false);
		GUS->SaveSettings();
		const TCHAR* Labels[] = { TEXT("Low"), TEXT("Medium"), TEXT("High"), TEXT("Epic") };
		PushToast(TEXT("Graphics Quality"), FString::Printf(TEXT("Preset set to %s and saved."), Labels[Clamped]), ECartelToastTone::Success, 2.5);
		BumpRevision();
	}
}

void UCartelGameSubsystem::ApplyResolutionPreset(int32 Width, int32 Height)
{
	if (!GEngine) return;
	if (UGameUserSettings* GUS = GEngine->GetGameUserSettings())
	{
		GUS->SetScreenResolution(FIntPoint(FMath::Max(640, Width), FMath::Max(360, Height)));
		GUS->ApplySettings(false);
		GUS->SaveSettings();
		PushToast(TEXT("Resolution Updated"), FString::Printf(TEXT("Set to %dx%d and saved."), Width, Height), ECartelToastTone::Success, 2.5);
		BumpRevision();
	}
}

void UCartelGameSubsystem::ApplyWindowModePreset(int32 ModeIndex)
{
	if (!GEngine) return;
	if (UGameUserSettings* GUS = GEngine->GetGameUserSettings())
	{
		EWindowMode::Type Mode = EWindowMode::WindowedFullscreen;
		FString Label = TEXT("Borderless");
		if (ModeIndex == 0) { Mode = EWindowMode::Fullscreen; Label = TEXT("Fullscreen"); }
		else if (ModeIndex == 2) { Mode = EWindowMode::Windowed; Label = TEXT("Windowed"); }
		GUS->SetFullscreenMode(Mode);
		GUS->ApplySettings(false);
		GUS->SaveSettings();
		PushToast(TEXT("Window Mode"), FString::Printf(TEXT("Switched to %s."), *Label), ECartelToastTone::Success, 2.5);
		BumpRevision();
	}
}

void UCartelGameSubsystem::ApplyResolutionScalePreset(float ScalePercent)
{
	if (!GEngine) return;
	if (UGameUserSettings* GUS = GEngine->GetGameUserSettings())
	{
		const float Clamped = FMath::Clamp(ScalePercent, 50.f, 100.f);
		GUS->SetResolutionScaleValueEx(Clamped);
		GUS->ApplySettings(false);
		GUS->SaveSettings();
		PushToast(TEXT("Resolution Scale"), FString::Printf(TEXT("Set to %.0f%% (lower = higher FPS)."), Clamped), ECartelToastTone::Success, 2.5);
		BumpRevision();
	}
}

void UCartelGameSubsystem::ToggleVSyncSetting()
{
	if (!GEngine) return;
	if (UGameUserSettings* GUS = GEngine->GetGameUserSettings())
	{
		const bool bNext = !GUS->IsVSyncEnabled();
		GUS->SetVSyncEnabled(bNext);
		GUS->ApplySettings(false);
		GUS->SaveSettings();
		PushToast(TEXT("VSync"), bNext ? TEXT("VSync enabled.") : TEXT("VSync disabled."), ECartelToastTone::Success, 2.5);
		BumpRevision();
	}
}

void UCartelGameSubsystem::ApplyFpsCapPreset(float Limit)
{
	if (!GEngine) return;
	if (UGameUserSettings* GUS = GEngine->GetGameUserSettings())
	{
		const float SafeLimit = Limit <= 0.f ? 0.f : FMath::Clamp(Limit, 20.f, 360.f);
		GUS->SetFrameRateLimit(SafeLimit);
		GUS->ApplySettings(false);
		GUS->SaveSettings();
		PushToast(TEXT("FPS Cap"), SafeLimit <= 0.f ? TEXT("Frame rate cap set to Unlimited.") : FString::Printf(TEXT("Frame rate capped at %.0f FPS."), SafeLimit), ECartelToastTone::Success, 2.5);
		BumpRevision();
	}
}

FString UCartelGameSubsystem::GetSettingsSummaryText() const
{
	if (!GEngine) return TEXT("Engine settings unavailable.");
	const UGameUserSettings* GUS = GEngine->GetGameUserSettings();
	if (!GUS) return TEXT("GameUserSettings unavailable.");
	const FIntPoint Res = GUS->GetScreenResolution();
	const int32 Quality = GUS->GetOverallScalabilityLevel();
	const TCHAR* QLabel = (Quality == 0) ? TEXT("Low") : (Quality == 1 ? TEXT("Medium") : (Quality == 2 ? TEXT("High") : (Quality == 3 ? TEXT("Epic") : TEXT("Custom"))));
	const EWindowMode::Type WM = GUS->GetFullscreenMode();
	const TCHAR* WLabel = (WM == EWindowMode::Fullscreen) ? TEXT("Fullscreen") : (WM == EWindowMode::Windowed ? TEXT("Windowed") : TEXT("Borderless"));
	const float Scale = GUS->GetResolutionScaleNormalized() * 100.f;
	const float Cap = GUS->GetFrameRateLimit();
	return FString::Printf(
		TEXT("Current: %dx%d  |  %s  |  Quality: %s  |  Scale: %.0f%%  |  VSync: %s  |  FPS Cap: %s"),
		Res.X,
		Res.Y,
		WLabel,
		QLabel,
		Scale,
		GUS->IsVSyncEnabled() ? TEXT("ON") : TEXT("OFF"),
		Cap <= 0.f ? TEXT("Unlimited") : *FString::Printf(TEXT("%.0f"), Cap));
}

void UCartelGameSubsystem::SyncPlayerInputMode()
{
	if (!CachedWorld.IsValid()) return;
	if (ACartelPlayerController* PC = Cast<ACartelPlayerController>(UGameplayStatics::GetPlayerController(CachedWorld.Get(), 0)))
	{
		PC->RefreshInputModeForHud();
	}
}

void UCartelGameSubsystem::PushToast(const FString& Title, const FString& Message, ECartelToastTone Tone, double DurationSec)
{
	Toast.bVisible = true;
	Toast.Title = Title;
	Toast.Message = Message;
	Toast.Tone = Tone;
	Toast.ExpiresAtSeconds = FPlatformTime::Seconds() + DurationSec;
	BumpRevision();
}

void UCartelGameSubsystem::LogActivity(const FString& Message, ECartelToastTone Tone)
{
	FCartelActivityEntry E;
	E.Day = State.Day;
	E.TimeLabel = FormatClock();
	E.Message = Message;
	E.Tone = Tone;
	State.ActivityLog.Insert(E, 0);
	if (State.ActivityLog.Num() > 40) State.ActivityLog.SetNum(40);
}

// ============================================================================
// Save / Load (3 slots, non-destructive JSON)
// ============================================================================

FString UCartelGameSubsystem::GetSlotPath(int32 SlotIndex) const
{
	const int32 SafeSlot = FMath::Clamp(SlotIndex, 1, 3);
	return FPaths::Combine(FPaths::ProjectSavedDir(), TEXT("CartelLife"), FString::Printf(TEXT("slot_%d.json"), SafeSlot));
}

bool UCartelGameSubsystem::DoesSlotExist(int32 SlotIndex) const
{
	return FPaths::FileExists(GetSlotPath(SlotIndex));
}

bool UCartelGameSubsystem::SaveSlot(int32 SlotIndex)
{
	const int32 SafeSlot = FMath::Clamp(SlotIndex, 1, 3);
	State.ActiveSaveSlot = SafeSlot;
	const FString Path = GetSlotPath(SafeSlot);
	IFileManager::Get().MakeDirectory(*FPaths::GetPath(Path), true);

	TSharedRef<FJsonObject> Obj = MakeShared<FJsonObject>();
	Obj->SetNumberField(TEXT("day"), State.Day);
	Obj->SetNumberField(TEXT("timeOfDayHours"), State.TimeOfDayHours);
	Obj->SetNumberField(TEXT("cashDirty"), State.CashDirty);
	Obj->SetNumberField(TEXT("cashClean"), State.CashClean);
	Obj->SetNumberField(TEXT("rawUnits"), State.RawUnits);
	Obj->SetNumberField(TEXT("baggedUnits"), State.BaggedUnits);
	Obj->SetNumberField(TEXT("cuttingAgent"), State.CuttingAgent);
	Obj->SetNumberField(TEXT("mixPurity"), State.MixPurity);
	Obj->SetNumberField(TEXT("deadDropReadyUnits"), State.DeadDropReadyUnits);
	Obj->SetNumberField(TEXT("reputation"), State.Reputation);
	Obj->SetNumberField(TEXT("heat"), State.Heat);
	Obj->SetBoolField(TEXT("bOwnsLaundromat"), State.bOwnsLaundromat);
	Obj->SetBoolField(TEXT("bOwnsGrowHouse"), State.bOwnsGrowHouse);
	Obj->SetBoolField(TEXT("bOwnsWarehouse"), State.bOwnsWarehouse);
	Obj->SetBoolField(TEXT("bOwnsMansion"), State.bOwnsMansion);
	Obj->SetBoolField(TEXT("bVictoryAchieved"), State.bVictoryAchieved);
	Obj->SetBoolField(TEXT("bCrewLookoutHired"), State.bCrewLookoutHired);
	Obj->SetBoolField(TEXT("bCrewPackerHired"), State.bCrewPackerHired);
	Obj->SetBoolField(TEXT("bCrewRunnerHired"), State.bCrewRunnerHired);
	Obj->SetBoolField(TEXT("bTurfAlleyOwned"), State.bTurfAlleyOwned);
	Obj->SetBoolField(TEXT("bTurfNorthOwned"), State.bTurfNorthOwned);
	Obj->SetNumberField(TEXT("backpackLevel"), State.BackpackLevel);
	Obj->SetNumberField(TEXT("shoeLevel"), State.ShoeLevel);
	Obj->SetNumberField(TEXT("scramblerLevel"), State.ScramblerLevel);
	Obj->SetNumberField(TEXT("securityLevel"), State.SecurityLevel);
	Obj->SetNumberField(TEXT("activeStrain"), static_cast<int32>(State.ActiveStrain));
	Obj->SetNumberField(TEXT("loyaltyMarco"), State.LoyaltyMarco);
	Obj->SetNumberField(TEXT("loyaltyNadia"), State.LoyaltyNadia);
	Obj->SetNumberField(TEXT("loyaltyTrev"), State.LoyaltyTrev);
	Obj->SetNumberField(TEXT("completedDeals"), State.CompletedDeals);
	Obj->SetNumberField(TEXT("timesBusted"), State.TimesBusted);
	Obj->SetNumberField(TEXT("totalDirtyEarned"), State.TotalDirtyEarned);
	Obj->SetNumberField(TEXT("totalCashWashed"), State.TotalCashWashed);
	Obj->SetNumberField(TEXT("bestPuritySold"), State.BestPuritySold);
	Obj->SetNumberField(TEXT("homeTier"), State.HomeTier);
	Obj->SetNumberField(TEXT("warehouseTier"), State.WarehouseTier);
	Obj->SetNumberField(TEXT("vehicleTier"), State.VehicleTier);
	Obj->SetNumberField(TEXT("weaponTier"), State.WeaponTier);
	Obj->SetNumberField(TEXT("combatStat"), State.CombatStat);
	Obj->SetNumberField(TEXT("stealthStat"), State.StealthStat);
	Obj->SetNumberField(TEXT("charismaStat"), State.CharismaStat);
	Obj->SetBoolField(TEXT("bHasBodyguard"), State.bHasBodyguard);
	Obj->SetBoolField(TEXT("bOwnsAirport"), State.bOwnsAirport);
	Obj->SetBoolField(TEXT("bOwnsPlane"), State.bOwnsPlane);
	Obj->SetNumberField(TEXT("pedestriansRobbed"), State.PedestriansRobbed);
	Obj->SetStringField(TEXT("activeEventTitle"), State.ActiveEventTitle);

	FString Output;
	TSharedRef<TJsonWriter<>> Writer = TJsonWriterFactory<>::Create(&Output);
	if (!FJsonSerializer::Serialize(Obj, Writer)) return false;

	const bool bOk = FFileHelper::SaveStringToFile(Output, *Path, FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
	if (bOk)
	{
		LastSaveStatus = FString::Printf(TEXT("Saved Slot %d (Day %d, %s Dirty, %s Clean)"), SafeSlot, State.Day, *FormatMoney(State.CashDirty), *FormatMoney(State.CashClean));
		PushToast(TEXT("Game Saved"), LastSaveStatus, ECartelToastTone::Success, 3.0);
	}
	BumpRevision();
	return bOk;
}

bool UCartelGameSubsystem::LoadSlot(int32 SlotIndex)
{
	const int32 SafeSlot = FMath::Clamp(SlotIndex, 1, 3);
	const FString Path = GetSlotPath(SafeSlot);
	FString Raw;
	if (!FFileHelper::LoadFileToString(Raw, *Path))
	{
		PushToast(TEXT("No Save Found"), FString::Printf(TEXT("Slot %d is empty. Press F5 to save first!"), SafeSlot), ECartelToastTone::Warning, 3.5);
		return false;
	}

	TSharedPtr<FJsonObject> Obj;
	TSharedRef<TJsonReader<>> Reader = TJsonReaderFactory<>::Create(Raw);
	if (!FJsonSerializer::Deserialize(Reader, Obj) || !Obj.IsValid())
	{
		PushToast(TEXT("Load Failed"), FString::Printf(TEXT("Slot %d JSON could not be read."), SafeSlot), ECartelToastTone::Error, 4.0);
		return false;
	}

	double Num = 0.0;
	if (Obj->TryGetNumberField(TEXT("day"), Num)) State.Day = FMath::Max(1, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("timeOfDayHours"), Num)) State.TimeOfDayHours = FMath::Clamp(Num, 0.0, 23.99);
	if (Obj->TryGetNumberField(TEXT("cashDirty"), Num)) State.CashDirty = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("cashClean"), Num)) State.CashClean = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("rawUnits"), Num)) State.RawUnits = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("baggedUnits"), Num)) State.BaggedUnits = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("cuttingAgent"), Num)) State.CuttingAgent = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("mixPurity"), Num)) State.MixPurity = FMath::Clamp(Num, 50.0, 100.0);
	if (Obj->TryGetNumberField(TEXT("deadDropReadyUnits"), Num)) State.DeadDropReadyUnits = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("reputation"), Num)) State.Reputation = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("heat"), Num)) State.Heat = FMath::Clamp(Num, 0.0, 100.0);
	bool bBool = false;
	if (Obj->TryGetBoolField(TEXT("bOwnsLaundromat"), bBool)) State.bOwnsLaundromat = bBool;
	if (Obj->TryGetBoolField(TEXT("bOwnsGrowHouse"), bBool)) State.bOwnsGrowHouse = bBool;
	if (Obj->TryGetBoolField(TEXT("bOwnsWarehouse"), bBool)) State.bOwnsWarehouse = bBool;
	if (Obj->TryGetBoolField(TEXT("bOwnsMansion"), bBool)) State.bOwnsMansion = bBool;
	if (Obj->TryGetBoolField(TEXT("bVictoryAchieved"), bBool)) State.bVictoryAchieved = bBool;
	if (Obj->TryGetBoolField(TEXT("bCrewLookoutHired"), bBool)) State.bCrewLookoutHired = bBool;
	if (Obj->TryGetBoolField(TEXT("bCrewPackerHired"), bBool)) State.bCrewPackerHired = bBool;
	if (Obj->TryGetBoolField(TEXT("bCrewRunnerHired"), bBool)) State.bCrewRunnerHired = bBool;
	if (Obj->TryGetBoolField(TEXT("bTurfAlleyOwned"), bBool)) State.bTurfAlleyOwned = bBool;
	if (Obj->TryGetBoolField(TEXT("bTurfNorthOwned"), bBool)) State.bTurfNorthOwned = bBool;
	if (Obj->TryGetNumberField(TEXT("backpackLevel"), Num)) State.BackpackLevel = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 1, 3);
	if (Obj->TryGetNumberField(TEXT("shoeLevel"), Num)) State.ShoeLevel = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 1, 3);
	if (Obj->TryGetNumberField(TEXT("scramblerLevel"), Num)) State.ScramblerLevel = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 1, 3);
	if (Obj->TryGetNumberField(TEXT("securityLevel"), Num)) State.SecurityLevel = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 1, 3);
	if (Obj->TryGetNumberField(TEXT("activeStrain"), Num)) State.ActiveStrain = static_cast<ECartelStrain>(FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 0, 2));
	if (Obj->TryGetNumberField(TEXT("loyaltyMarco"), Num)) State.LoyaltyMarco = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("loyaltyNadia"), Num)) State.LoyaltyNadia = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("loyaltyTrev"), Num)) State.LoyaltyTrev = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("completedDeals"), Num)) State.CompletedDeals = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("timesBusted"), Num)) State.TimesBusted = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("totalDirtyEarned"), Num)) State.TotalDirtyEarned = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("totalCashWashed"), Num)) State.TotalCashWashed = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("bestPuritySold"), Num)) State.BestPuritySold = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 50, 100);
	if (Obj->TryGetNumberField(TEXT("homeTier"), Num)) State.HomeTier = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 0, 4);
	if (Obj->TryGetNumberField(TEXT("warehouseTier"), Num)) State.WarehouseTier = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 0, 3);
	if (Obj->TryGetNumberField(TEXT("vehicleTier"), Num)) State.VehicleTier = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 0, 5);
	if (Obj->TryGetNumberField(TEXT("weaponTier"), Num)) State.WeaponTier = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 0, 5);
	if (Obj->TryGetNumberField(TEXT("combatStat"), Num)) State.CombatStat = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 1, 100);
	if (Obj->TryGetNumberField(TEXT("stealthStat"), Num)) State.StealthStat = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 1, 100);
	if (Obj->TryGetNumberField(TEXT("charismaStat"), Num)) State.CharismaStat = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 1, 100);
	if (Obj->TryGetBoolField(TEXT("bHasBodyguard"), bBool)) State.bHasBodyguard = bBool;
	if (Obj->TryGetBoolField(TEXT("bOwnsAirport"), bBool)) State.bOwnsAirport = bBool;
	if (Obj->TryGetBoolField(TEXT("bOwnsPlane"), bBool)) State.bOwnsPlane = bBool;
	if (Obj->TryGetNumberField(TEXT("pedestriansRobbed"), Num)) State.PedestriansRobbed = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	FString EvStr;
	if (Obj->TryGetStringField(TEXT("activeEventTitle"), EvStr)) State.ActiveEventTitle = EvStr;

	State.ActiveSaveSlot = SafeSlot;
	State.Suspicion = 0.0;
	SpawnDailyOrders();
	ApplyCashPalletVisibility();
	ApplyCrewVisibility();
	ApplyTurfVisuals();
	ApplyUpgradeEffectsToPlayer();
	if (CachedWorld.IsValid()) UpdateSunLighting(CachedWorld.Get());

	LastSaveStatus = FString::Printf(TEXT("Loaded Slot %d (Day %d, %s Dirty, %s Clean)"), SafeSlot, State.Day, *FormatMoney(State.CashDirty), *FormatMoney(State.CashClean));
	PushToast(TEXT("Save Loaded!"), LastSaveStatus, ECartelToastTone::Success, 4.0);
	BumpRevision();
	return true;
}

FString UCartelGameSubsystem::GetActiveSaveSummary() const
{
	return FString::Printf(TEXT("%s\nPath: %s"), *LastSaveStatus, *GetSlotPath(State.ActiveSaveSlot));
}

void UCartelGameSubsystem::ResetNewGame()
{
	const int32 KeptSlot = State.ActiveSaveSlot;
	State = FCartelGameState();
	State.ActiveSaveSlot = KeptSlot;
	SpawnDailyOrders();
	ApplyCashPalletVisibility();
	ApplyCrewVisibility();
	ApplyTurfVisuals();
	ApplyUpgradeEffectsToPlayer();
	if (CachedWorld.IsValid()) UpdateSunLighting(CachedWorld.Get());
	PushToast(TEXT("New Game Started"), TEXT("Fresh Day 1 state loaded. Save with F5 when ready."), ECartelToastTone::Info, 3.5);
	BumpRevision();
}

// ============================================================================
// Dev Cheats
// ============================================================================

void UCartelGameSubsystem::DevAddDirtyCash(int32 Amount)
{
	State.CashDirty = FMath::Max(0, State.CashDirty + Amount);
	ApplyCashPalletVisibility();
	PushToast(TEXT("[DEV] Dirty Cash"), FString::Printf(TEXT("+%s Dirty (now %s)"), *FormatMoney(Amount), *FormatMoney(State.CashDirty)), ECartelToastTone::Info, 2.5);
	BumpRevision();
}

void UCartelGameSubsystem::DevAddCleanCash(int32 Amount)
{
	State.CashClean = FMath::Max(0, State.CashClean + Amount);
	PushToast(TEXT("[DEV] Clean Cash"), FString::Printf(TEXT("+%s Clean (now %s)"), *FormatMoney(Amount), *FormatMoney(State.CashClean)), ECartelToastTone::Info, 2.5);
	BumpRevision();
}

void UCartelGameSubsystem::DevAddRawAndBags(int32 RawAmount, int32 BagAmount)
{
	State.RawUnits += RawAmount;
	State.BaggedUnits += BagAmount;
	PushToast(TEXT("[DEV] Inventory"), FString::Printf(TEXT("+%d Raw, +%d Bags"), RawAmount, BagAmount), ECartelToastTone::Info, 2.5);
	BumpRevision();
}

void UCartelGameSubsystem::DevClearHeat()
{
	State.Heat = 0.0;
	State.Suspicion = 0.0;
	if (CachedWorld.IsValid())
	{
		TArray<AActor*> Npcs;
		UGameplayStatics::GetAllActorsOfClass(CachedWorld.Get(), ACartelNPC::StaticClass(), Npcs);
		for (AActor* A : Npcs)
		{
			if (ACartelNPC* Npc = Cast<ACartelNPC>(A))
			{
				if (Npc->GetRole() == ECartelNpcRole::Police) Npc->ResetToPatrol();
			}
		}
	}
	PushToast(TEXT("[DEV] Heat Cleared"), TEXT("Heat & Suspicion reset to 0%."), ECartelToastTone::Success, 2.5);
	BumpRevision();
}

void UCartelGameSubsystem::DevToggleLaundromat()
{
	State.bOwnsLaundromat = !State.bOwnsLaundromat;
	ApplyCashPalletVisibility();
	ApplyCrewVisibility();
	PushToast(TEXT("[DEV] Laundromat"), State.bOwnsLaundromat ? TEXT("Laundromat OWNED (Cash Pallets & Crew visible)") : TEXT("Laundromat unowned"), ECartelToastTone::Info, 3.0);
	BumpRevision();
}

void UCartelGameSubsystem::DevToggleGrowHouse()
{
	State.bOwnsGrowHouse = !State.bOwnsGrowHouse;
	ApplyCashPalletVisibility();
	PushToast(TEXT("[DEV] Grow House"), State.bOwnsGrowHouse ? TEXT("Grow House OWNED (+4 Raw/day harvest & Grow Cash Pallet visible)") : TEXT("Grow House unowned"), ECartelToastTone::Info, 3.0);
	BumpRevision();
}

void UCartelGameSubsystem::DevToggleWarehouse()
{
	State.bOwnsWarehouse = !State.bOwnsWarehouse;
	ApplyCashPalletVisibility();
	PushToast(TEXT("[DEV] Warehouse"), State.bOwnsWarehouse ? TEXT("Warehouse OWNED (+8 Raw/day, Safe Hub & Cash Pallet visible)") : TEXT("Warehouse unowned"), ECartelToastTone::Info, 3.0);
	BumpRevision();
}

void UCartelGameSubsystem::DevToggleMansion()
{
	State.bOwnsMansion = !State.bOwnsMansion;
	ApplyCashPalletVisibility();
	PushToast(TEXT("[DEV] Mansion"), State.bOwnsMansion ? TEXT("Mansion OWNED (5% wash rate, $5k/day auto-wash & Safe Hub)") : TEXT("Mansion unowned"), ECartelToastTone::Info, 3.0);
	BumpRevision();
}

void UCartelGameSubsystem::DevClaimAllTurf()
{
	State.bTurfAlleyOwned = true;
	State.bTurfNorthOwned = true;
	ApplyCrewVisibility();
	ApplyTurfVisuals();
	PushToast(TEXT("[DEV] Turf Claimed"), TEXT("Alley & North Block controlled (+$700 Dirty/day tribute)."), ECartelToastTone::Success, 3.0);
	BumpRevision();
}

void UCartelGameSubsystem::DevAdvanceTimeHours(double DeltaHours)
{
	State.TimeOfDayHours += DeltaHours;
	while (State.TimeOfDayHours >= 24.0) State.TimeOfDayHours -= 24.0;
	while (State.TimeOfDayHours < 0.0) State.TimeOfDayHours += 24.0;
	if (CachedWorld.IsValid()) UpdateSunLighting(CachedWorld.Get());
	PushToast(TEXT("[DEV] Clock"), FString::Printf(TEXT("Time set to %s%s"), *FormatClock(), IsCurfewActive() ? TEXT(" (CURFEW)") : TEXT("")), ECartelToastTone::Info, 2.5);
	BumpRevision();
}

void UCartelGameSubsystem::DevTriggerPoliceChase()
{
	if (!CachedWorld.IsValid()) return;
	TArray<AActor*> Npcs;
	UGameplayStatics::GetAllActorsOfClass(CachedWorld.Get(), ACartelNPC::StaticClass(), Npcs);
	for (AActor* A : Npcs)
	{
		if (ACartelNPC* Npc = Cast<ACartelNPC>(A))
		{
			if (Npc->GetRole() == ECartelNpcRole::Police)
			{
				Npc->ForceStartChase();
				break;
			}
		}
	}
	State.Suspicion = 100.0;
	CloseAllDrawers();
	PushToast(TEXT("[DEV] Chase Active"), TEXT("Police officer chasing you! Sprint inside your Apartment or an owned Hub to escape."), ECartelToastTone::Error, 4.5);
	BumpRevision();
}

void UCartelGameSubsystem::DevTeleportToZone(const FString& ZoneName)
{
	if (!CachedWorld.IsValid()) return;
	ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(CachedWorld.Get(), 0));
	if (!Player) return;

	Player->SetActorLocation(GetZoneLocation(ZoneName));
	CloseAllDrawers();
	PushToast(TEXT("[DEV] Teleported"), FString::Printf(TEXT("Moved to %s."), *ZoneName), ECartelToastTone::Info, 2.5);
}

void UCartelGameSubsystem::DevSpawnFreshOrders()
{
	SpawnDailyOrders();
	PushToast(TEXT("[DEV] Orders Reset"), TEXT("3 fresh Street Buyer orders spawned."), ECartelToastTone::Success, 2.5);
	BumpRevision();
}

// ============================================================================
// Formatting helpers
// ============================================================================

FString UCartelGameSubsystem::FormatMoney(int32 Amount)
{
	const bool bNeg = Amount < 0;
	const int32 AbsVal = FMath::Abs(Amount);
	FString Digits = FString::FromInt(AbsVal);
	FString Out;
	int32 Count = 0;
	for (int32 i = Digits.Len() - 1; i >= 0; --i)
	{
		if (Count > 0 && (Count % 3) == 0) Out = TEXT(",") + Out;
		Out = FString::Chr(Digits[i]) + Out;
		++Count;
	}
	return bNeg ? FString::Printf(TEXT("-$%s"), *Out) : FString::Printf(TEXT("$%s"), *Out);
}

FString UCartelGameSubsystem::GetStrainLabel(ECartelStrain Strain)
{
	switch (Strain)
	{
	case ECartelStrain::SilverHaze: return TEXT("Silver Haze");
	case ECartelStrain::MidnightGold: return TEXT("Midnight Gold");
	default: return TEXT("Standard");
	}
}

int32 UCartelGameSubsystem::GetBuyerLoyalty(const FString& BuyerName) const
{
	if (BuyerName.Contains(TEXT("Nadia"))) return State.LoyaltyNadia;
	if (BuyerName.Contains(TEXT("Trev"))) return State.LoyaltyTrev;
	return State.LoyaltyMarco;
}

void UCartelGameSubsystem::AddBuyerLoyalty(const FString& BuyerName, int32 Delta)
{
	if (BuyerName.Contains(TEXT("Nadia"))) State.LoyaltyNadia = FMath::Clamp(State.LoyaltyNadia + Delta, 0, 10);
	else if (BuyerName.Contains(TEXT("Trev"))) State.LoyaltyTrev = FMath::Clamp(State.LoyaltyTrev + Delta, 0, 10);
	else State.LoyaltyMarco = FMath::Clamp(State.LoyaltyMarco + Delta, 0, 10);
}

FString UCartelGameSubsystem::GetPendingDealSummary() const
{
	if (!State.Orders.IsValidIndex(PendingDealOrderIndex)) return TEXT("No active deal.");
	const FCartelBuyerOrder& O = State.Orders[PendingDealOrderIndex];
	const int32 Loyalty = GetBuyerLoyalty(O.BuyerName);
	const bool bMatch = (State.ActiveStrain == O.PreferredStrain);
	const double StrainMult = (State.ActiveStrain == ECartelStrain::MidnightGold) ? 1.45 : (State.ActiveStrain == ECartelStrain::SilverHaze ? 1.22 : 1.0);
	const double PrefMult = bMatch ? 1.15 : 1.0;
	const double LoyaltyMult = 1.0 + FMath::Min(Loyalty, 8) * 0.04;
	const double PurityMult = (State.MixPurity >= 85.0) ? 1.15 : (State.MixPurity >= 72.0 ? 1.0 : 0.85);
	const int32 FairPay = static_cast<int32>(FMath::RoundToInt(static_cast<double>(O.PayoutDirty) * StrainMult * PrefMult * LoyaltyMult * PurityMult));
	const int32 MidChance = FMath::Clamp(58 + Loyalty * 6 + (bMatch ? 18 : 0) + (State.MixPurity >= 85.0 ? 12 : 0), 30, 96);
	const int32 HighChance = FMath::Clamp(32 + Loyalty * 6 + (bMatch ? 20 : 0) + (State.MixPurity >= 85.0 ? 10 : 0), 15, 86);
	return FString::Printf(
		TEXT("Buyer: %s  (Loyalty Lv%d)   |   Order: %d Bag(s)\nPreferred Strain: %s   |   Your Batch: %s (%d%%)%s\nFair Offer: %s (100%%)   |   +15%% Chance: %d%%   |   +30%% Chance: %d%%"),
		*O.BuyerName,
		Loyalty,
		O.BagsWanted,
		*GetStrainLabel(O.PreferredStrain),
		*GetStrainLabel(State.ActiveStrain),
		static_cast<int32>(FMath::RoundToInt(State.MixPurity)),
		bMatch ? TEXT("  [MATCH +15%!]") : TEXT(""),
		*FormatMoney(FairPay),
		MidChance,
		HighChance);
}

FString UCartelGameSubsystem::GetVictoryStatsText() const
{
	const int32 HubsOwned = 1 + (State.bOwnsLaundromat ? 1 : 0) + (State.bOwnsGrowHouse ? 1 : 0) + (State.bOwnsWarehouse ? 1 : 0) + (State.bOwnsMansion ? 1 : 0);
	const int32 TurfOwned = (State.bTurfAlleyOwned ? 1 : 0) + (State.bTurfNorthOwned ? 1 : 0);
	const int32 CrewHired = (State.bCrewLookoutHired ? 1 : 0) + (State.bCrewPackerHired ? 1 : 0) + (State.bCrewRunnerHired ? 1 : 0);
	return FString::Printf(
		TEXT("Days Elapsed: %d   |   Rank: %s\nTotal Deals Completed: %d   |   Best Purity Sold: %d%%\nTotal Dirty Earned: %s   |   Total Cash Washed: %s\nProperties Owned: %d / 5   |   Rival Turf Held: %d / 2   |   Crew Hired: %d / 3\nTimes Busted: %d"),
		State.Day,
		*GetRankTitle(),
		State.CompletedDeals,
		State.BestPuritySold,
		*FormatMoney(State.TotalDirtyEarned),
		*FormatMoney(State.TotalCashWashed),
		HubsOwned,
		TurfOwned,
		CrewHired,
		State.TimesBusted);
}

FString UCartelGameSubsystem::FormatClock() const
{
	const int32 TotalMin = static_cast<int32>(FMath::RoundToInt(State.TimeOfDayHours * 60.0));
	const int32 Hour = (TotalMin / 60) % 24;
	const int32 Min = TotalMin % 60;
	return FString::Printf(TEXT("%02d:%02d"), Hour, Min);
}

bool UCartelGameSubsystem::IsCurfewActive() const
{
	return State.TimeOfDayHours >= 21.0 || State.TimeOfDayHours < 5.0;
}

int32 UCartelGameSubsystem::GetCarryCapacity() const
{
	if (State.BackpackLevel >= 3) return 48;
	if (State.BackpackLevel == 2) return 24;
	return 12;
}

int32 UCartelGameSubsystem::GetCarriedCount() const
{
	return State.RawUnits + State.BaggedUnits;
}

double UCartelGameSubsystem::GetHeatMultiplier() const
{
	return FMath::Max(0.4, 1.0 - static_cast<double>(FMath::Max(0, State.ScramblerLevel - 1)) * 0.22);
}

FString UCartelGameSubsystem::GetRankTitle() const
{
	if (State.bOwnsMansion) return TEXT("Empire Kingpin");
	if (State.bOwnsWarehouse) return TEXT("Cartel Boss");
	if (State.bOwnsGrowHouse && State.bOwnsLaundromat) return TEXT("Street Kingpin");
	if (State.bOwnsLaundromat) return TEXT("Hub Operator");
	if (State.Reputation >= 6) return TEXT("Block Hustler");
	if (State.Reputation >= 3) return TEXT("Corner Runner");
	return TEXT("Small-Time Dealer");
}

FString UCartelGameSubsystem::GetActiveObjectiveText() const
{
	if (!CachedWorld.IsValid()) return TEXT("OBJ: Explore the block");
	ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(CachedWorld.Get(), 0));
	if (!Player) return TEXT("OBJ: Ready");

	FString TargetName = TEXT("Apartment Bed");
	ECartelStationKind WantStation = ECartelStationKind::ApartmentBed;
	int32 WantBuyerIdx = -1;

	if (State.RawUnits == 0 && State.BaggedUnits == 0 && State.DeadDropReadyUnits == 0 && State.CashClean < 60 && State.CashDirty < 60)
	{
		return TEXT("OBJ: Rob a Pedestrian [E] for $60+ Clean");
	}
	if (State.RawUnits == 0 && State.BaggedUnits == 0 && State.DeadDropReadyUnits == 0 && (State.CashClean >= 60 || State.CashDirty >= 60))
	{
		return TEXT("OBJ: Buy Raw from Trey (Dealer) [E]");
	}
	if (State.DeadDropReadyUnits > 0 && State.RawUnits == 0)
	{
		TargetName = TEXT("Alley Dead Drop");
		WantStation = ECartelStationKind::DeadDrop;
	}
	else if (State.BaggedUnits < 2 && State.RawUnits > 0)
	{
		TargetName = TEXT("Packing Table");
		WantStation = ECartelStationKind::PackingTable;
	}
	else if (State.BaggedUnits >= 1)
	{
		for (int32 i = 0; i < State.Orders.Num(); ++i)
		{
			if (!State.Orders[i].bCompleted)
			{
				TargetName = State.Orders[i].BuyerName;
				WantBuyerIdx = i;
				break;
			}
		}
	}

	if (WantBuyerIdx == -1 && WantStation == ECartelStationKind::ApartmentBed)
	{
		if (!State.bOwnsLaundromat && State.CashClean < 5000)
		{
			TargetName = TEXT("Street Exchange");
			WantStation = ECartelStationKind::StreetExchange;
		}
		else if (!State.bOwnsLaundromat && State.CashClean >= 5000)
		{
			TargetName = TEXT("Laundromat Sign");
			WantStation = ECartelStationKind::LaundromatBuySign;
		}
		else if (!State.bOwnsGrowHouse && State.CashClean >= 12000)
		{
			TargetName = TEXT("Grow House Sign");
			WantStation = ECartelStationKind::GrowHouseSign;
		}
		else if (!State.bOwnsWarehouse && State.CashClean >= 28000)
		{
			TargetName = TEXT("Warehouse Sign");
			WantStation = ECartelStationKind::WarehouseSign;
		}
		else if (!State.bOwnsMansion && State.CashClean >= 65000)
		{
			TargetName = TEXT("Mansion Sign");
			WantStation = ECartelStationKind::MansionSign;
		}
	}

	FVector TargetPos = FVector::ZeroVector;
	bool bFound = false;
	if (WantBuyerIdx >= 0)
	{
		TArray<AActor*> Npcs;
		UGameplayStatics::GetAllActorsOfClass(CachedWorld.Get(), ACartelNPC::StaticClass(), Npcs);
		for (AActor* A : Npcs)
		{
			if (ACartelNPC* Npc = Cast<ACartelNPC>(A))
			{
				if (Npc->GetRole() == ECartelNpcRole::Buyer && Npc->GetOrderIndex() == WantBuyerIdx)
				{
					TargetPos = Npc->GetActorLocation();
					bFound = true;
					break;
				}
			}
		}
	}
	else
	{
		TArray<AActor*> Stations;
		UGameplayStatics::GetAllActorsOfClass(CachedWorld.Get(), ACartelStation::StaticClass(), Stations);
		for (AActor* A : Stations)
		{
			if (ACartelStation* St = Cast<ACartelStation>(A))
			{
				if (St->GetStationKind() == WantStation)
				{
					TargetPos = St->GetActorLocation();
					bFound = true;
					break;
				}
			}
		}
	}

	if (!bFound) return FString::Printf(TEXT("OBJ: %s"), *TargetName);
	const int32 Meters = static_cast<int32>(FMath::RoundToInt(static_cast<double>(FVector::Dist2D(Player->GetActorLocation(), TargetPos)) / 100.0));
	return FString::Printf(TEXT("OBJ: %s — %dm"), *TargetName, FMath::Max(0, Meters));
}

FString UCartelGameSubsystem::GetNextStepHint() const
{
	if (State.RawUnits == 0 && State.BaggedUnits == 0 && State.DeadDropReadyUnits == 0 && State.CashClean < 60 && State.CashDirty < 60)
	{
		return TEXT("NEXT: You start broke! Walk up to a pedestrian and press [E] to rob clean starter cash ($20-$165)");
	}
	if (State.RawUnits == 0 && State.BaggedUnits == 0 && State.DeadDropReadyUnits == 0 && (State.CashClean >= 60 || State.CashDirty >= 60))
	{
		return TEXT("NEXT: Find Trey (Dealer) nearby and press [E] to buy 2 Raw stash ($60)");
	}
	if (State.BaggedUnits < 2 && State.RawUnits > 0)
	{
		return TEXT("NEXT: Use the Packing Table [E] inside your Safehouse (or Mixing Table to stretch with Cut!)");
	}
	if (State.DeadDropReadyUnits > 0 && State.RawUnits == 0)
	{
		return TEXT("NEXT: Walk to the Alley Dead Drop [E] to collect your raw stash");
	}
	if (State.BaggedUnits >= 1)
	{
		for (const FCartelBuyerOrder& O : State.Orders)
		{
			if (!O.bCompleted)
			{
				return FString::Printf(TEXT("NEXT: Sell to %s (%s) or any street pedestrian [E]"), *O.BuyerName, *O.SpotHint);
			}
		}
		return TEXT("NEXT: Sell remaining bags to roaming pedestrians [E] for Dirty cash!");
	}
	if (!State.bOwnsLaundromat && State.CashClean < 5000)
	{
		return TEXT("NEXT: Wash dirty cash at Street Exchange [E] until you hit $5,000 Clean for the Laundromat");
	}
	if (!State.bOwnsLaundromat && State.CashClean >= 5000)
	{
		return TEXT("NEXT: Buy the Downtown Laundromat across the street [E]!");
	}
	if (!State.bOwnsGrowHouse && State.CashClean >= 12000)
	{
		return TEXT("NEXT: Buy the Suburban Grow House ($12k Clean) north of the Laundromat [E]!");
	}
	if (!State.bOwnsGrowHouse)
	{
		return TEXT("NEXT: Wash dirty cash at Laundromat (12% fee) to save $12,000 Clean for the Grow House");
	}
	if (!State.bOwnsWarehouse && State.CashClean >= 28000)
	{
		return TEXT("NEXT: Buy the Distribution Warehouse ($28k Clean) north of your Safehouse [E]!");
	}
	if (!State.bOwnsMansion && State.CashClean >= 65000)
	{
		return TEXT("NEXT: Buy the Fortified Hillside Mansion ($65k Clean) south of your Safehouse [E]!");
	}
	if (!State.bOwnsMansion)
	{
		return TEXT("NEXT: Claim Turf, hire Crew in Phone [Tab], and launder to reach $65,000 Clean for the Mansion");
	}
	return TEXT("NEXT: Empire Complete! Manage turf, vault washes, or keep expanding in sandbox mode");
}

FString UCartelGameSubsystem::GetDebugSummary() const
{
	int32 Stations = 0;
	int32 Npcs = 0;
	if (CachedWorld.IsValid())
	{
		TArray<AActor*> Tmp;
		UGameplayStatics::GetAllActorsOfClass(CachedWorld.Get(), ACartelStation::StaticClass(), Tmp);
		Stations = Tmp.Num();
		Tmp.Empty();
		UGameplayStatics::GetAllActorsOfClass(CachedWorld.Get(), ACartelNPC::StaticClass(), Tmp);
		Npcs = Tmp.Num();
	}
	return FString::Printf(
		TEXT("Day %d %s | %s | Pack %d/%d | Pur:%d%% | L:%d GH:%d WH:%d M:%d | T:%d%d | C:%d%d%d"),
		State.Day,
		*FormatClock(),
		*GetRankTitle(),
		GetCarriedCount(),
		GetCarryCapacity(),
		static_cast<int32>(FMath::RoundToInt(State.MixPurity)),
		State.bOwnsLaundromat ? 1 : 0,
		State.bOwnsGrowHouse ? 1 : 0,
		State.bOwnsWarehouse ? 1 : 0,
		State.bOwnsMansion ? 1 : 0,
		State.bTurfAlleyOwned ? 1 : 0,
		State.bTurfNorthOwned ? 1 : 0,
		State.bCrewLookoutHired ? 1 : 0,
		State.bCrewPackerHired ? 1 : 0,
		State.bCrewRunnerHired ? 1 : 0);
}
