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
#include "Engine/SkyLight.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/World.h"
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
			TEXT("Walk [WASD], Interact [E], Toggle 1st/3rd Cam [V], Burner Phone [Tab], Help [F1], Dev [F2]."),
			ECartelToastTone::Info,
			7.5);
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
		ACartelStation* St = World->SpawnActor<ACartelStation>(Loc, FRotator(0.f, Yaw, 0.f), Params);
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
		ACartelNPC* Npc = World->SpawnActor<ACartelNPC>(Pts[0] + FVector(0.f, 0.f, 92.f), FRotator::ZeroRotator, Params);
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

	SpawnStationAt(ECartelStationKind::PackingTable, TEXT("Packing Table"), FindMarkerPos(TEXT("CL_Spawn_PackingTable"), FVector(-780.f, -220.f, 0.f)));
	SpawnStationAt(ECartelStationKind::MixingTable, TEXT("Mixing Table"), FindMarkerPos(TEXT("CL_Spawn_MixingTable"), FVector(-760.f, 80.f, 0.f)));
	SpawnStationAt(ECartelStationKind::ApartmentBed, TEXT("Apartment Bed"), FindMarkerPos(TEXT("CL_Spawn_ApartmentBed"), FVector(-800.f, 220.f, 0.f)));
	SpawnStationAt(ECartelStationKind::DeadDrop, TEXT("Alley Dead Drop"), FindMarkerPos(TEXT("CL_Spawn_DeadDrop"), FVector(260.f, -680.f, 0.f)));
	SpawnStationAt(ECartelStationKind::StreetExchange, TEXT("Street Exchange"), FindMarkerPos(TEXT("CL_Spawn_StreetExchange"), FVector(180.f, 520.f, 0.f)));
	SpawnStationAt(ECartelStationKind::LaundromatBuySign, TEXT("Laundromat Sign"), FindMarkerPos(TEXT("CL_Spawn_LaundromatSign"), FVector(760.f, 180.f, 0.f)));
	SpawnStationAt(ECartelStationKind::LaundromatCounter, TEXT("Laundromat Counter"), FindMarkerPos(TEXT("CL_Spawn_LaundromatCounter"), FVector(1040.f, 0.f, 0.f)));
	SpawnStationAt(ECartelStationKind::GrowHouseSign, TEXT("Grow House Sign"), FindMarkerPos(TEXT("CL_Spawn_GrowHouseSign"), FVector(1040.f, 760.f, 0.f)));
	SpawnStationAt(ECartelStationKind::GrowHouseRack, TEXT("Grow House Rack"), FindMarkerPos(TEXT("CL_Spawn_GrowHouseRack"), FVector(1260.f, 980.f, 0.f)));
	SpawnStationAt(ECartelStationKind::WarehouseSign, TEXT("Warehouse Sign"), FindMarkerPos(TEXT("CL_Spawn_WarehouseSign"), FVector(-200.f, 920.f, 0.f)));
	SpawnStationAt(ECartelStationKind::WarehouseRack, TEXT("Warehouse Rack"), FindMarkerPos(TEXT("CL_Spawn_WarehouseRack"), FVector(-780.f, 1120.f, 0.f)));
	SpawnStationAt(ECartelStationKind::MansionSign, TEXT("Mansion Sign"), FindMarkerPos(TEXT("CL_Spawn_MansionSign"), FVector(-200.f, -820.f, 0.f)));
	SpawnStationAt(ECartelStationKind::VaultDesk, TEXT("Empire Vault Desk"), FindMarkerPos(TEXT("CL_Spawn_VaultDesk"), FVector(-760.f, -1000.f, 0.f)));
	// Rival Turf Banners
	SpawnStationAt(ECartelStationKind::TurfMarker, TEXT("Alley Turf"), FindMarkerPos(TEXT("CL_Spawn_TurfAlley"), FVector(40.f, -720.f, 0.f)), 0.f, FName(TEXT("CL_Turf_Alley")));
	SpawnStationAt(ECartelStationKind::TurfMarker, TEXT("North Block Turf"), FindMarkerPos(TEXT("CL_Spawn_TurfNorth"), FVector(40.f, 1120.f, 0.f)), 0.f, FName(TEXT("CL_Turf_North")));
	// Cash pallets strictly inside owned laundering hubs / owned houses
	SpawnStationAt(ECartelStationKind::CashPallet, TEXT("Laundromat Cash Pallet"), FindMarkerPos(TEXT("CL_Spawn_CashPallet_Laundromat"), FVector(1160.f, -190.f, 0.f)), 0.f, FName(TEXT("CL_Cash_Laundromat")));
	SpawnStationAt(ECartelStationKind::CashPallet, TEXT("Apartment Cash Pallet"), FindMarkerPos(TEXT("CL_Spawn_CashPallet_House"), FVector(-340.f, -280.f, 0.f)), 0.f, FName(TEXT("CL_Cash_House")));
	SpawnStationAt(ECartelStationKind::CashPallet, TEXT("Grow House Cash Pallet"), FindMarkerPos(TEXT("CL_Spawn_CashPallet_GrowHouse"), FVector(1080.f, 1080.f, 0.f)), 0.f, FName(TEXT("CL_Cash_GrowHouse")));
	SpawnStationAt(ECartelStationKind::CashPallet, TEXT("Warehouse Cash Pallet"), FindMarkerPos(TEXT("CL_Spawn_CashPallet_Warehouse"), FVector(-420.f, 1260.f, 0.f)), 0.f, FName(TEXT("CL_Cash_Warehouse")));
	SpawnStationAt(ECartelStationKind::CashPallet, TEXT("Mansion Cash Pallet"), FindMarkerPos(TEXT("CL_Spawn_CashPallet_Mansion"), FVector(-420.f, -1160.f, 0.f)), 0.f, FName(TEXT("CL_Cash_Mansion")));
	// Stealth hiding dumpsters (Alley & North Block)
	SpawnStationAt(ECartelStationKind::HidingSpot, TEXT("Alley Dumpster"), FindMarkerPos(TEXT("CL_Spawn_Dumpster_Alley"), FVector(80.f, -490.f, 0.f)), 90.f);
	SpawnStationAt(ECartelStationKind::HidingSpot, TEXT("North Block Dumpster"), FindMarkerPos(TEXT("CL_Spawn_Dumpster_North"), FVector(80.f, 740.f, 0.f)), 90.f);

	// Drivable player street sedan on the wet tarmac road
	{
		FActorSpawnParameters CarParams;
		CarParams.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		const FVector CarPos = FindMarkerPos(TEXT("CL_Spawn_PlayerCar"), FVector(410.f, -120.f, 2.f));
		World->SpawnActor<ACartelVehicle>(CarPos, FRotator(0.f, 90.f, 0.f), CarParams);
	}

	// Street Buyers matching initial orders
	SpawnNpcAt(ECartelNpcRole::Buyer, TEXT("Marco"), { FVector(120.f, -120.f, 0.f), FVector(260.f, 140.f, 0.f), FVector(80.f, 260.f, 0.f) }, 0);
	SpawnNpcAt(ECartelNpcRole::Buyer, TEXT("Nadia"), { FVector(340.f, 440.f, 0.f), FVector(520.f, 280.f, 0.f) }, 1);
	SpawnNpcAt(ECartelNpcRole::Buyer, TEXT("Trev"), { FVector(460.f, -460.f, 0.f), FVector(220.f, -340.f, 0.f) }, 2);

	// Patrolling Police (respects curfew 21:00 - 05:00 & sight cone)
	SpawnNpcAt(ECartelNpcRole::Police, TEXT("Officer Bell"), { FVector(320.f, 1180.f, 0.f), FVector(320.f, -880.f, 0.f), FVector(610.f, -880.f, 0.f), FVector(610.f, 1180.f, 0.f) }, -1);
	SpawnNpcAt(ECartelNpcRole::Police, TEXT("Officer Diaz"), { FVector(620.f, -720.f, 0.f), FVector(40.f, -560.f, 0.f), FVector(40.f, 680.f, 0.f) }, -1);

	// Active Crew Members (visible when hired / unlocked)
	SpawnNpcAt(ECartelNpcRole::Crew, TEXT("Kieran (Lookout)"), { FVector(860.f, -120.f, 0.f) }, -1);
	SpawnNpcAt(ECartelNpcRole::Crew, TEXT("Dante (Packer)"), { FVector(1200.f, 820.f, 0.f) }, -1);
	SpawnNpcAt(ECartelNpcRole::Crew, TEXT("Sasha (Runner)"), { FVector(-320.f, 980.f, 0.f) }, -1);

	// Rival Gang Enforcers guarding uncaptured turf
	SpawnNpcAt(ECartelNpcRole::Rival, TEXT("Vex (Redline)"), { FVector(-40.f, -660.f, 0.f) }, -1);
	SpawnNpcAt(ECartelNpcRole::Rival, TEXT("Rico (Jackals)"), { FVector(110.f, 1220.f, 0.f) }, -1);

	ApplyCashPalletVisibility();
	ApplyCrewVisibility();
	ApplyTurfVisuals();
	ApplyUpgradeEffectsToPlayer();
}

void UCartelGameSubsystem::BuildFallbackStreetBlock(UWorld* World)
{
	if (!World) return;

	// Ground asphalt & sidewalks (covers T1..T5 district cleanly)
	SpawnBlockBox(World, FVector(220.f, 80.f, -20.f), FVector(46.f, 44.f, 0.4f), FLinearColor(0.09f, 0.095f, 0.11f), 0.36f, 0.08f);
	SpawnBlockBox(World, FVector(-550.f, 0.f, -12.f), FVector(8.5f, 9.5f, 0.25f), FLinearColor(0.24f, 0.22f, 0.20f), 0.78f, 0.0f); // Apartment floor
	SpawnBlockBox(World, FVector(450.f, 80.f, -14.f), FVector(5.0f, 36.f, 0.28f), FLinearColor(0.11f, 0.11f, 0.13f), 0.25f, 0.10f); // Wet road stripe
	SpawnBlockBox(World, FVector(1040.f, 0.f, -12.f), FVector(6.2f, 7.6f, 0.25f), FLinearColor(0.26f, 0.28f, 0.30f), 0.65f, 0.05f); // Laundromat floor
	SpawnBlockBox(World, FVector(1170.f, 990.f, -12.f), FVector(6.0f, 5.6f, 0.25f), FLinearColor(0.20f, 0.22f, 0.21f), 0.72f, 0.02f); // Grow House floor
	SpawnBlockBox(World, FVector(-600.f, 1110.f, -12.f), FVector(9.2f, 7.2f, 0.25f), FLinearColor(0.22f, 0.21f, 0.19f), 0.78f, 0.04f); // T4 Warehouse floor
	SpawnBlockBox(World, FVector(-600.f, -1000.f, -12.f), FVector(9.2f, 6.6f, 0.25f), FLinearColor(0.32f, 0.29f, 0.24f), 0.42f, 0.08f); // T5 Mansion floor

	// Raised concrete curbs along both sides of the wet road
	SpawnBlockBox(World, FVector(190.f, 80.f, 4.f), FVector(0.32f, 36.f, 0.16f), FLinearColor(0.34f, 0.34f, 0.36f), 0.76f);
	SpawnBlockBox(World, FVector(710.f, 80.f, 4.f), FVector(0.32f, 36.f, 0.16f), FLinearColor(0.34f, 0.34f, 0.36f), 0.76f);

	// Dashed yellow center stripe & crosswalk bars
	for (int32 i = -6; i <= 6; ++i)
	{
		SpawnBlockBox(World, FVector(450.f, static_cast<float>(i) * 220.f, 0.5f), FVector(0.14f, 1.1f, 0.02f), FLinearColor(0.88f, 0.68f, 0.14f), 0.42f);
	}
	for (int32 i = -3; i <= 3; ++i)
	{
		SpawnBlockBox(World, FVector(265.f + static_cast<float>(i + 3) * 62.f, 0.f, 0.5f), FVector(0.38f, 2.2f, 0.02f), FLinearColor(0.82f, 0.84f, 0.86f), 0.55f);
	}

	// T1 Apartment Walls (safe zone matches ACartelCharacter::IsInsideApartment: X [-950, -150], Y [-450, 450])
	const FLinearColor BrickCol(0.32f, 0.20f, 0.16f);
	SpawnBlockBox(World, FVector(-950.f, 0.f, 160.f), FVector(0.35f, 9.2f, 3.2f), BrickCol, 0.85f);
	SpawnBlockBox(World, FVector(-550.f, -450.f, 160.f), FVector(8.2f, 0.35f, 3.2f), BrickCol, 0.85f);
	SpawnBlockBox(World, FVector(-550.f, 450.f, 160.f), FVector(8.2f, 0.35f, 3.2f), BrickCol, 0.85f);
	// Front wall with wide doorway opening at Y in [-130, 130]
	SpawnBlockBox(World, FVector(-150.f, -290.f, 160.f), FVector(0.35f, 3.2f, 3.2f), BrickCol, 0.85f);
	SpawnBlockBox(World, FVector(-150.f, 290.f, 160.f), FVector(0.35f, 3.2f, 3.2f), BrickCol, 0.85f);
	SpawnBlockBox(World, FVector(-150.f, 0.f, 285.f), FVector(0.38f, 2.8f, 0.7f), FLinearColor(0.18f, 0.16f, 0.14f), 0.8f); // Header
	SpawnBlockBox(World, FVector(-550.f, 0.f, 330.f), FVector(8.6f, 9.6f, 0.28f), FLinearColor(0.14f, 0.14f, 0.16f), 0.85f); // Roof

	// T2 Downtown Laundromat Shell
	const FLinearColor TileWallCol(0.28f, 0.34f, 0.40f);
	SpawnBlockBox(World, FVector(1340.f, 0.f, 175.f), FVector(0.35f, 7.6f, 3.5f), TileWallCol, 0.58f);
	SpawnBlockBox(World, FVector(1040.f, -380.f, 175.f), FVector(6.2f, 0.35f, 3.5f), TileWallCol, 0.58f);
	SpawnBlockBox(World, FVector(1040.f, 380.f, 175.f), FVector(6.2f, 0.35f, 3.5f), TileWallCol, 0.58f);
	SpawnBlockBox(World, FVector(740.f, -260.f, 175.f), FVector(0.35f, 2.4f, 3.5f), TileWallCol, 0.58f);
	SpawnBlockBox(World, FVector(740.f, 260.f, 175.f), FVector(0.35f, 2.4f, 3.5f), TileWallCol, 0.58f);
	SpawnBlockBox(World, FVector(740.f, 0.f, 300.f), FVector(0.45f, 3.0f, 0.85f), FLinearColor(0.08f, 0.42f, 0.65f), 0.35f);
	SpawnBlockBox(World, FVector(1040.f, 0.f, 355.f), FVector(6.5f, 8.0f, 0.25f), FLinearColor(0.14f, 0.16f, 0.19f), 0.82f);

	// T3 Suburban Grow House Shell (X [880, 1460], Y [720, 1260], South doorway X [960, 1140])
	const FLinearColor GrowWallCol(0.24f, 0.26f, 0.24f);
	SpawnBlockBox(World, FVector(1170.f, 1260.f, 165.f), FVector(5.9f, 0.35f, 3.3f), GrowWallCol, 0.78f);
	SpawnBlockBox(World, FVector(880.f, 990.f, 165.f), FVector(0.35f, 5.5f, 3.3f), GrowWallCol, 0.78f);
	SpawnBlockBox(World, FVector(1460.f, 990.f, 165.f), FVector(0.35f, 5.5f, 3.3f), GrowWallCol, 0.78f);
	SpawnBlockBox(World, FVector(920.f, 720.f, 165.f), FVector(0.85f, 0.35f, 3.3f), GrowWallCol, 0.78f);
	SpawnBlockBox(World, FVector(1300.f, 720.f, 165.f), FVector(3.2f, 0.35f, 3.3f), GrowWallCol, 0.78f);
	SpawnBlockBox(World, FVector(1050.f, 720.f, 285.f), FVector(1.85f, 0.42f, 0.7f), FLinearColor(0.14f, 0.38f, 0.22f), 0.50f);
	SpawnBlockBox(World, FVector(1170.f, 990.f, 338.f), FVector(6.2f, 5.8f, 0.26f), FLinearColor(0.13f, 0.14f, 0.15f), 0.85f);

	// T4 Distribution Warehouse Shell (X [-1050, -150], Y [760, 1460], East doorway Y [980, 1220])
	const FLinearColor WhWallCol(0.24f, 0.22f, 0.18f);
	SpawnBlockBox(World, FVector(-1050.f, 1110.f, 195.f), FVector(0.38f, 7.2f, 3.9f), WhWallCol, 0.86f);
	SpawnBlockBox(World, FVector(-600.f, 760.f, 195.f), FVector(9.2f, 0.38f, 3.9f), WhWallCol, 0.86f);
	SpawnBlockBox(World, FVector(-600.f, 1460.f, 195.f), FVector(9.2f, 0.38f, 3.9f), WhWallCol, 0.86f);
	SpawnBlockBox(World, FVector(-150.f, 870.f, 195.f), FVector(0.38f, 2.2f, 3.9f), WhWallCol, 0.86f);
	SpawnBlockBox(World, FVector(-150.f, 1340.f, 195.f), FVector(0.38f, 2.4f, 3.9f), WhWallCol, 0.86f);
	SpawnBlockBox(World, FVector(-150.f, 1100.f, 330.f), FVector(0.45f, 2.8f, 1.1f), FLinearColor(0.56f, 0.34f, 0.12f), 0.48f);
	SpawnBlockBox(World, FVector(-600.f, 1110.f, 396.f), FVector(9.5f, 7.4f, 0.28f), FLinearColor(0.14f, 0.14f, 0.15f), 0.88f);

	// T5 Fortified Hillside Mansion Shell (X [-1050, -150], Y [-1320, -680], East doorway Y [-1120, -880])
	const FLinearColor MansionWallCol(0.76f, 0.72f, 0.65f);
	SpawnBlockBox(World, FVector(-1050.f, -1000.f, 195.f), FVector(0.40f, 6.6f, 3.9f), MansionWallCol, 0.56f);
	SpawnBlockBox(World, FVector(-600.f, -1320.f, 195.f), FVector(9.2f, 0.40f, 3.9f), MansionWallCol, 0.56f);
	SpawnBlockBox(World, FVector(-600.f, -680.f, 195.f), FVector(9.2f, 0.40f, 3.9f), MansionWallCol, 0.56f);
	SpawnBlockBox(World, FVector(-150.f, -1220.f, 195.f), FVector(0.40f, 2.0f, 3.9f), MansionWallCol, 0.56f);
	SpawnBlockBox(World, FVector(-150.f, -780.f, 195.f), FVector(0.40f, 2.0f, 3.9f), MansionWallCol, 0.56f);
	SpawnBlockBox(World, FVector(-150.f, -1000.f, 330.f), FVector(0.48f, 2.8f, 1.0f), FLinearColor(0.84f, 0.68f, 0.22f), 0.30f, 0.45f);
	SpawnBlockBox(World, FVector(-600.f, -1000.f, 396.f), FVector(9.6f, 6.9f, 0.30f), FLinearColor(0.22f, 0.18f, 0.14f), 0.74f);

	// Alley brick walls behind Dead Drop (shifted east to avoid overlapping T5 Mansion)
	SpawnBlockBox(World, FVector(360.f, -960.f, 160.f), FVector(3.6f, 0.4f, 3.2f), FLinearColor(0.22f, 0.16f, 0.14f), 0.9f);
	SpawnBlockBox(World, FVector(540.f, -760.f, 120.f), FVector(0.4f, 4.0f, 2.4f), FLinearColor(0.20f, 0.18f, 0.16f), 0.9f);

	// Parked street vehicles (sedan & delivery van silhouettes)
	SpawnBlockBox(World, FVector(285.f, -380.f, 44.f), FVector(1.75f, 3.9f, 0.72f), FLinearColor(0.12f, 0.16f, 0.24f), 0.28f, 0.55f);
	SpawnBlockBox(World, FVector(285.f, -390.f, 102.f), FVector(1.52f, 2.1f, 0.56f), FLinearColor(0.08f, 0.11f, 0.16f), 0.20f, 0.45f);
	SpawnBlockBox(World, FVector(615.f, 520.f, 70.f), FVector(1.9f, 4.4f, 1.32f), FLinearColor(0.68f, 0.70f, 0.72f), 0.42f, 0.25f);
	SpawnBlockBox(World, FVector(615.f, 315.f, 56.f), FVector(1.85f, 1.0f, 0.82f), FLinearColor(0.62f, 0.64f, 0.68f), 0.38f, 0.30f);

	// Atmospheric streetlamps + practical warm lights
	SpawnWarmLamp(World, FVector(-550.f, 0.f, 270.f), FLinearColor(1.0f, 0.82f, 0.55f), 1900.f, 950.f);
	SpawnWarmLamp(World, FVector(1040.f, 0.f, 280.f), FLinearColor(0.65f, 0.88f, 1.0f), 2600.f, 1100.f);
	SpawnWarmLamp(World, FVector(1170.f, 990.f, 280.f), FLinearColor(0.74f, 0.38f, 1.0f), 2400.f, 1050.f);
	SpawnWarmLamp(World, FVector(-600.f, 1110.f, 320.f), FLinearColor(1.0f, 0.70f, 0.32f), 2800.f, 1200.f);
	SpawnWarmLamp(World, FVector(-600.f, -1000.f, 320.f), FLinearColor(1.0f, 0.88f, 0.52f), 3200.f, 1300.f);
	SpawnWarmLamp(World, FVector(180.f, -540.f, 310.f), FLinearColor(1.0f, 0.72f, 0.34f), 2400.f, 1050.f);
	SpawnWarmLamp(World, FVector(180.f, 520.f, 310.f), FLinearColor(1.0f, 0.72f, 0.34f), 2400.f, 1050.f);
	SpawnWarmLamp(World, FVector(450.f, 0.f, 440.f), FLinearColor(1.0f, 0.76f, 0.44f), 3200.f, 1400.f);

	// Street lamp poles + horizontal arms + amber bulbs
	SpawnBlockBox(World, FVector(180.f, -560.f, 180.f), FVector(0.14f, 0.14f, 3.6f), FLinearColor(0.12f, 0.13f, 0.15f), 0.4f, 0.7f);
	SpawnBlockBox(World, FVector(220.f, -560.f, 355.f), FVector(0.95f, 0.10f, 0.10f), FLinearColor(0.14f, 0.15f, 0.18f), 0.4f, 0.7f);
	SpawnBlockBox(World, FVector(262.f, -560.f, 344.f), FVector(0.24f, 0.18f, 0.10f), FLinearColor(1.0f, 0.80f, 0.42f), 0.2f, 0.0f);
	SpawnBlockBox(World, FVector(180.f, 560.f, 180.f), FVector(0.14f, 0.14f, 3.6f), FLinearColor(0.12f, 0.13f, 0.15f), 0.4f, 0.7f);
	SpawnBlockBox(World, FVector(220.f, 560.f, 355.f), FVector(0.95f, 0.10f, 0.10f), FLinearColor(0.14f, 0.15f, 0.18f), 0.4f, 0.7f);
	SpawnBlockBox(World, FVector(262.f, 560.f, 344.f), FVector(0.24f, 0.18f, 0.10f), FLinearColor(1.0f, 0.80f, 0.42f), 0.2f, 0.0f);

	// Ensure at least one DirectionalLight exists for Day/Night cycle
	TArray<AActor*> DirLights;
	UGameplayStatics::GetAllActorsOfClass(World, ADirectionalLight::StaticClass(), DirLights);
	if (DirLights.Num() == 0)
	{
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		if (ADirectionalLight* Sun = World->SpawnActor<ADirectionalLight>(FVector(0.f, 0.f, 1000.f), FRotator(-38.f, 35.f, 0.f), Params))
		{
			Sun->GetLightComponent()->SetMobility(EComponentMobility::Movable);
			Sun->GetLightComponent()->SetIntensity(6.0f);
		}
	}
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
		Sun->GetLightComponent()->SetIntensity(FMath::Lerp(7.0f, 3.2f, Warmth));
		Sun->GetLightComponent()->SetLightColor(FMath::Lerp(FLinearColor(1.0f, 0.96f, 0.88f), FLinearColor(1.0f, 0.65f, 0.36f), Warmth));
	}
	else
	{
		Sun->GetLightComponent()->SetIntensity(0.75f);
		Sun->GetLightComponent()->SetLightColor(FLinearColor(0.32f, 0.44f, 0.78f));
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
	else if (Npc->GetRole() == ECartelNpcRole::Crew)
	{
		PushToast(FString::Printf(TEXT("%s"), *Npc->GetDisplayName()), TEXT("On duty! Working your empire operations overnight."), ECartelToastTone::Info, 3.5);
	}
	else if (Npc->GetRole() == ECartelNpcRole::Rival)
	{
		const bool bAlley = Npc->GetDisplayName().Contains(TEXT("Vex"));
		ClaimTurf(bAlley ? TEXT("Alley") : TEXT("North"), false);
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
			Player->SetActorLocation(FVector(-520.f, 0.f, 110.f));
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
	if (bNext) { bDevOpen = false; bPhoneOpen = false; bDealOpen = false; bVictoryOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::ToggleDevPanel()
{
	const bool bNext = !bDevOpen;
	bDevOpen = bNext;
	if (bNext) { bHelpOpen = false; bPhoneOpen = false; bDealOpen = false; bVictoryOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::TogglePhone()
{
	const bool bNext = !bPhoneOpen;
	bPhoneOpen = bNext;
	if (bNext) { bHelpOpen = false; bDevOpen = false; bDealOpen = false; bVictoryOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::OpenVictoryScreen()
{
	bVictoryOpen = true;
	bHelpOpen = false;
	bDevOpen = false;
	bPhoneOpen = false;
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
	bDealOpen = false;
	bVictoryOpen = false;
	PendingDealOrderIndex = -1;
	PendingDealNpc.Reset();
	SyncPlayerInputMode();
	BumpRevision();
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
	if (Obj->TryGetNumberField(TEXT("reputation"), Num)) State.Reputation = FMath::Max(1, static_cast<int32>(FMath::RoundToInt(Num)));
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

	FVector Dest(-520.f, 0.f, 110.f);
	if (ZoneName == TEXT("Alley")) Dest = FVector(120.f, -540.f, 110.f);
	else if (ZoneName == TEXT("Exchange")) Dest = FVector(120.f, 380.f, 110.f);
	else if (ZoneName == TEXT("Laundromat")) Dest = FVector(650.f, 0.f, 110.f);
	else if (ZoneName == TEXT("GrowHouse")) Dest = FVector(1040.f, 920.f, 110.f);
	else if (ZoneName == TEXT("Warehouse")) Dest = FVector(-340.f, 1080.f, 110.f);
	else if (ZoneName == TEXT("Mansion")) Dest = FVector(-360.f, -1000.f, 110.f);
	Player->SetActorLocation(Dest);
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
	if (State.BaggedUnits < 2 && State.RawUnits > 0)
	{
		return TEXT("NEXT: Use the Packing Table [E] inside your Apartment (or Mixing Table to stretch with Cut!)");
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
				return FString::Printf(TEXT("NEXT: Deliver %d bag(s) to %s (%s)"), O.BagsWanted, *O.BuyerName, *O.SpotHint);
			}
		}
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
		return TEXT("NEXT: Buy the Distribution Warehouse ($28k Clean) north of your Apartment [E]!");
	}
	if (!State.bOwnsMansion && State.CashClean >= 65000)
	{
		return TEXT("NEXT: Buy the Fortified Hillside Mansion ($65k Clean) south of your Apartment [E]!");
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
