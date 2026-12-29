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

	auto SpawnStationAt = [&](ECartelStationKind Kind, const FString& Label, const FVector& Loc, float Yaw = 0.f) {
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		ACartelStation* St = World->SpawnActor<ACartelStation>(Loc, FRotator(0.f, Yaw, 0.f), Params);
		if (St) St->ConfigureStation(Kind, Label);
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
	SpawnStationAt(ECartelStationKind::ApartmentBed, TEXT("Apartment Bed"), FindMarkerPos(TEXT("CL_Spawn_ApartmentBed"), FVector(-800.f, 220.f, 0.f)));
	SpawnStationAt(ECartelStationKind::DeadDrop, TEXT("Alley Dead Drop"), FindMarkerPos(TEXT("CL_Spawn_DeadDrop"), FVector(260.f, -680.f, 0.f)));
	SpawnStationAt(ECartelStationKind::StreetExchange, TEXT("Street Exchange"), FindMarkerPos(TEXT("CL_Spawn_StreetExchange"), FVector(180.f, 520.f, 0.f)));
	SpawnStationAt(ECartelStationKind::LaundromatBuySign, TEXT("Laundromat Sign"), FindMarkerPos(TEXT("CL_Spawn_LaundromatSign"), FVector(760.f, 180.f, 0.f)));
	SpawnStationAt(ECartelStationKind::LaundromatCounter, TEXT("Laundromat Counter"), FindMarkerPos(TEXT("CL_Spawn_LaundromatCounter"), FVector(1040.f, 0.f, 0.f)));
	// Cash pallets strictly inside owned laundering hubs / owned houses
	SpawnStationAt(ECartelStationKind::CashPallet, TEXT("Laundromat Cash Pallet"), FindMarkerPos(TEXT("CL_Spawn_CashPallet_Laundromat"), FVector(1160.f, -190.f, 0.f)));
	SpawnStationAt(ECartelStationKind::CashPallet, TEXT("Apartment Cash Pallet"), FindMarkerPos(TEXT("CL_Spawn_CashPallet_House"), FVector(-340.f, -280.f, 0.f)));

	// Street Buyers matching initial orders
	SpawnNpcAt(ECartelNpcRole::Buyer, TEXT("Marco"), { FVector(120.f, -120.f, 0.f), FVector(260.f, 140.f, 0.f), FVector(80.f, 260.f, 0.f) }, 0);
	SpawnNpcAt(ECartelNpcRole::Buyer, TEXT("Nadia"), { FVector(340.f, 440.f, 0.f), FVector(520.f, 280.f, 0.f) }, 1);
	SpawnNpcAt(ECartelNpcRole::Buyer, TEXT("Trev"), { FVector(460.f, -460.f, 0.f), FVector(220.f, -340.f, 0.f) }, 2);

	// Patrolling Police (respects curfew 21:00 - 05:00 & sight cone)
	SpawnNpcAt(ECartelNpcRole::Police, TEXT("Officer Bell"), { FVector(320.f, 820.f, 0.f), FVector(320.f, -820.f, 0.f), FVector(610.f, -820.f, 0.f), FVector(610.f, 820.f, 0.f) }, -1);
	SpawnNpcAt(ECartelNpcRole::Police, TEXT("Officer Diaz"), { FVector(620.f, -720.f, 0.f), FVector(40.f, -720.f, 0.f), FVector(40.f, 680.f, 0.f) }, -1);

	// Crew Lookout (visible once Laundromat is owned!)
	SpawnNpcAt(ECartelNpcRole::Crew, TEXT("Kieran (Lookout)"), { FVector(860.f, -120.f, 0.f) }, -1);

	ApplyCashPalletVisibility();
	ApplyCrewVisibility();
}

void UCartelGameSubsystem::BuildFallbackStreetBlock(UWorld* World)
{
	if (!World) return;

	// Ground asphalt & sidewalks (realistic moody wet tarmac look even without downloaded textures)
	SpawnBlockBox(World, FVector(150.f, 0.f, -20.f), FVector(36.f, 28.f, 0.4f), FLinearColor(0.09f, 0.095f, 0.11f), 0.36f, 0.08f);
	SpawnBlockBox(World, FVector(-550.f, 0.f, -12.f), FVector(8.5f, 9.5f, 0.25f), FLinearColor(0.24f, 0.22f, 0.20f), 0.78f, 0.0f); // Apartment floor
	SpawnBlockBox(World, FVector(450.f, 0.f, -14.f), FVector(5.0f, 24.f, 0.28f), FLinearColor(0.11f, 0.11f, 0.13f), 0.25f, 0.10f); // Wet road stripe
	SpawnBlockBox(World, FVector(1040.f, 0.f, -12.f), FVector(6.2f, 7.6f, 0.25f), FLinearColor(0.26f, 0.28f, 0.30f), 0.65f, 0.05f); // Laundromat floor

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

	// Alley brick walls behind Dead Drop
	SpawnBlockBox(World, FVector(120.f, -920.f, 160.f), FVector(6.8f, 0.4f, 3.2f), FLinearColor(0.22f, 0.16f, 0.14f), 0.9f);
	SpawnBlockBox(World, FVector(460.f, -720.f, 120.f), FVector(0.4f, 4.2f, 2.4f), FLinearColor(0.20f, 0.18f, 0.16f), 0.9f);

	// Atmospheric streetlamps + practical warm lights
	SpawnWarmLamp(World, FVector(-550.f, 0.f, 270.f), FLinearColor(1.0f, 0.82f, 0.55f), 1900.f, 950.f);
	SpawnWarmLamp(World, FVector(1040.f, 0.f, 280.f), FLinearColor(0.65f, 0.88f, 1.0f), 2600.f, 1100.f);
	SpawnWarmLamp(World, FVector(180.f, -540.f, 310.f), FLinearColor(1.0f, 0.72f, 0.34f), 2400.f, 1050.f);
	SpawnWarmLamp(World, FVector(180.f, 520.f, 310.f), FLinearColor(1.0f, 0.72f, 0.34f), 2400.f, 1050.f);
	SpawnWarmLamp(World, FVector(450.f, 0.f, 440.f), FLinearColor(1.0f, 0.76f, 0.44f), 3200.f, 1400.f);

	// Street lamp poles
	SpawnBlockBox(World, FVector(180.f, -560.f, 180.f), FVector(0.14f, 0.14f, 3.6f), FLinearColor(0.12f, 0.13f, 0.15f), 0.4f, 0.7f);
	SpawnBlockBox(World, FVector(180.f, 560.f, 180.f), FVector(0.14f, 0.14f, 3.6f), FLinearColor(0.12f, 0.13f, 0.15f), 0.4f, 0.7f);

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
		const bool bShow = State.bOwnsLaundromat && State.CashDirty >= 200;
		St->SetStationHidden(!bShow);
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
		if (!Npc || Npc->GetRole() != ECartelNpcRole::Crew) continue;
		Npc->SetActorHiddenInGame(!State.bOwnsLaundromat);
		Npc->SetActorEnableCollision(State.bOwnsLaundromat);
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
			State.Heat = FMath::Min(100.0, State.Heat + 1.5);
			LogActivity(FString::Printf(TEXT("Packed 1 baggie (Raw: %d, Bags: %d)."), State.RawUnits, State.BaggedUnits), ECartelToastTone::Success);
			PushToast(TEXT("Packed 1 Bag!"), FString::Printf(TEXT("Now carrying %d bag(s) (%d raw left). Walk out to a Buyer!"), State.BaggedUnits, State.RawUnits), ECartelToastTone::Success, 3.0);
		}
		else
		{
			PushToast(TEXT("Out of Raw!"), TEXT("Open Burner Phone [Tab] to order a Dead Drop, then pick it up in the Alley."), ECartelToastTone::Warning, 4.5);
		}
		break;

	case ECartelStationKind::DeadDrop:
		if (State.DeadDropReadyUnits > 0)
		{
			const int32 Got = State.DeadDropReadyUnits;
			State.RawUnits += Got;
			State.DeadDropReadyUnits = 0;
			State.Heat = FMath::Min(100.0, State.Heat + 4.0);
			LogActivity(FString::Printf(TEXT("Picked up %d raw units from Alley Dead Drop."), Got), ECartelToastTone::Success);
			PushToast(TEXT("Dead Drop Secured!"), FString::Printf(TEXT("+%d Raw collected. Bring it to your Apartment Packing Table!"), Got), ECartelToastTone::Success, 4.0);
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
			State.Heat = FMath::Min(100.0, State.Heat + 3.0);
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
				State.Heat = FMath::Max(0.0, State.Heat - 2.0);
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

	case ECartelStationKind::ApartmentBed:
		SleepNextDay();
		break;

	case ECartelStationKind::CashPallet:
		PushToast(TEXT("Hub Cash Stash"), FString::Printf(TEXT("%s Dirty stored inside your owned hub."), *FormatMoney(State.CashDirty)), ECartelToastTone::Info, 3.0);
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
			State.BaggedUnits -= O.BagsWanted;
			State.CashDirty += O.PayoutDirty;
			State.CompletedDeals += 1;
			State.Reputation += 1;
			State.Heat = FMath::Min(100.0, State.Heat + 5.5);
			O.bAccepted = true;
			O.bCompleted = true;
			Npc->TriggerDealAnimation();
			ApplyCashPalletVisibility();
			LogActivity(FString::Printf(TEXT("Sold %d bag(s) to %s for %s Dirty."), O.BagsWanted, *Npc->GetDisplayName(), *FormatMoney(O.PayoutDirty)), ECartelToastTone::Success);
			PushToast(TEXT("Deal Completed!"), FString::Printf(TEXT("+%s Dirty from %s! Heat +5.5%%"), *FormatMoney(O.PayoutDirty), *Npc->GetDisplayName()), ECartelToastTone::Success, 4.5);
		}
		else if (State.BaggedUnits >= 1)
		{
			State.BaggedUnits -= 1;
			State.CashDirty += 145;
			State.CompletedDeals += 1;
			State.Heat = FMath::Min(100.0, State.Heat + 4.0);
			Npc->TriggerDealAnimation();
			ApplyCashPalletVisibility();
			PushToast(TEXT("Quick Sale!"), TEXT("Sold 1 bag for +$145 Dirty."), ECartelToastTone::Success, 3.5);
		}
		BumpRevision();
	}
	else if (Npc->GetRole() == ECartelNpcRole::Crew)
	{
		PushToast(TEXT("Crew Lookout"), TEXT("Everything on the block is quiet. Watching for patrol cars!"), ECartelToastTone::Info, 3.5);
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

	// Automatic overnight wash at owned Laundromat
	int32 AutoWashed = 0;
	if (State.bOwnsLaundromat && State.CashDirty >= 500)
	{
		AutoWashed = FMath::Min(State.CashDirty, 1500);
		const int32 CleanOut = static_cast<int32>(FMath::RoundToInt(static_cast<double>(AutoWashed) * 0.88));
		State.CashDirty -= AutoWashed;
		State.CashClean += CleanOut;
	}

	SpawnDailyOrders();
	ApplyCashPalletVisibility();
	if (CachedWorld.IsValid()) UpdateSunLighting(CachedWorld.Get());
	SaveSlot(State.ActiveSaveSlot);

	const FString Msg = AutoWashed > 0
		? FString::Printf(TEXT("Day %d started! Heat cooled, +2 free Dead Drop raw, Laundromat auto-washed %s."), State.Day, *FormatMoney(AutoWashed))
		: FString::Printf(TEXT("Day %d started! Heat cooled, fresh buyer orders & +2 Dead Drop raw ready."), State.Day);
	LogActivity(Msg, ECartelToastTone::Success);
	PushToast(FString::Printf(TEXT("Day %d — 08:00"), State.Day), Msg, ECartelToastTone::Success, 5.5);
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
	const int32 Fine = FMath::Min(State.CashDirty / 2, 1000);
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
	if (bNext) { bDevOpen = false; bPhoneOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::ToggleDevPanel()
{
	const bool bNext = !bDevOpen;
	bDevOpen = bNext;
	if (bNext) { bHelpOpen = false; bPhoneOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::TogglePhone()
{
	const bool bNext = !bPhoneOpen;
	bPhoneOpen = bNext;
	if (bNext) { bHelpOpen = false; bDevOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::CloseAllDrawers()
{
	bHelpOpen = false;
	bDevOpen = false;
	bPhoneOpen = false;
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
	Obj->SetNumberField(TEXT("deadDropReadyUnits"), State.DeadDropReadyUnits);
	Obj->SetNumberField(TEXT("reputation"), State.Reputation);
	Obj->SetNumberField(TEXT("heat"), State.Heat);
	Obj->SetBoolField(TEXT("bOwnsLaundromat"), State.bOwnsLaundromat);
	Obj->SetBoolField(TEXT("bOwnsGrowHouse"), State.bOwnsGrowHouse);
	Obj->SetNumberField(TEXT("completedDeals"), State.CompletedDeals);
	Obj->SetNumberField(TEXT("timesBusted"), State.TimesBusted);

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
	if (Obj->TryGetNumberField(TEXT("deadDropReadyUnits"), Num)) State.DeadDropReadyUnits = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("reputation"), Num)) State.Reputation = FMath::Max(1, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("heat"), Num)) State.Heat = FMath::Clamp(Num, 0.0, 100.0);
	bool bBool = false;
	if (Obj->TryGetBoolField(TEXT("bOwnsLaundromat"), bBool)) State.bOwnsLaundromat = bBool;
	if (Obj->TryGetBoolField(TEXT("bOwnsGrowHouse"), bBool)) State.bOwnsGrowHouse = bBool;
	if (Obj->TryGetNumberField(TEXT("completedDeals"), Num)) State.CompletedDeals = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("timesBusted"), Num)) State.TimesBusted = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));

	State.ActiveSaveSlot = SafeSlot;
	State.Suspicion = 0.0;
	SpawnDailyOrders();
	ApplyCashPalletVisibility();
	ApplyCrewVisibility();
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
	PushToast(TEXT("[DEV] Chase Active"), TEXT("Police officer chasing you! Sprint inside your Apartment to escape."), ECartelToastTone::Error, 4.5);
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

FString UCartelGameSubsystem::GetNextStepHint() const
{
	if (State.BaggedUnits < 2 && State.RawUnits > 0)
	{
		return TEXT("NEXT: Use the Packing Table [E] inside your Apartment to bag product");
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
	return TEXT("NEXT: Sleep in your Apartment Bed [E] to start the next day & cool Heat");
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
		TEXT("Day %d %s | Deals: %d | Busted: %d | Stations: %d | NPCs: %d | Laundromat: %s"),
		State.Day,
		*FormatClock(),
		State.CompletedDeals,
		State.TimesBusted,
		Stations,
		Npcs,
		State.bOwnsLaundromat ? TEXT("OWNED") : TEXT("No"));
}
