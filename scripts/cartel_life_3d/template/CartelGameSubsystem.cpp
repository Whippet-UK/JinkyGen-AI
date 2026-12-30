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
#include "Misc/PackageName.h"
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
	if (DoesSlotExist(1) && LoadSlot(1, false))
	{
		bPendingRestoreZoneOnSpawn = true;
		LastSaveStatus = FString::Printf(TEXT("Auto-loaded Slot 1 (Day %d, %s)"), State.Day, *State.CurrentZoneName);
		LogActivity(LastSaveStatus, ECartelToastTone::Info);
	}
	else
	{
		RollDailyMarketAndEvent();
		SpawnDailyOrders();
		LogActivity(TEXT("CartelLife3D started. Rob citizens ($0-$9.5k by wealth), run errands, recruit crew, and seize rival plots."), ECartelToastTone::Info);
	}
	EnsureCitizensAndPlotsInitialized();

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
	ObjectiveBeaconActor.Reset();
	Super::Deinitialize();
}

void UCartelGameSubsystem::OnPostLoadMap(UWorld* LoadedWorld)
{
	if (!LoadedWorld || !LoadedWorld->IsGameWorld()) return;
	ObjectiveBeaconActor.Reset();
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

		// Restore player to last saved zone (or Apartment step if fresh start)
		if (ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(World, 0)))
		{
			if (bPendingRestoreZoneOnSpawn && !State.CurrentZoneName.IsEmpty())
			{
				bPendingRestoreZoneOnSpawn = false;
				Player->SetActorLocation(GetZoneLocation(State.CurrentZoneName));
			}
			else if (Player->GetActorLocation().Size2D() < 50.f)
			{
				Player->SetActorLocation(FVector(-520.f, 0.f, 110.f));
			}
		}

		PushToast(
			TEXT("Welcome to CartelLife3D"),
			FString::Printf(TEXT("Day %d • %s | %s"), State.Day, *State.MarketEventTitle, TEXT("Phone [Tab] • Errands • Fast Travel")),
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
	// Street Errands board (low-heat clean cash odd jobs) + Fast Travel Signposts (Main City / Warehouses / Mansion / Airport)
	SpawnStationAt(ECartelStationKind::ErrandBoard, TEXT("Street Errands Board"), FindMarkerPos(TEXT("CL_Spawn_ErrandBoard"), FVector(-1920.f, 420.f, 0.f)), 0.f);
	SpawnStationAt(ECartelStationKind::FastTravelSign, TEXT("Fast Travel — Main City"), FindMarkerPos(TEXT("CL_Spawn_TravelMain"), FVector(-1820.f, -260.f, 0.f)), 0.f, FName(TEXT("CL_Travel_MainCity")));
	SpawnStationAt(ECartelStationKind::FastTravelSign, TEXT("Fast Travel — Warehouses"), FindMarkerPos(TEXT("CL_Spawn_TravelWarehouse"), FVector(-2260.f, 6900.f, 0.f)), 0.f, FName(TEXT("CL_Travel_Warehouses")));
	SpawnStationAt(ECartelStationKind::FastTravelSign, TEXT("Fast Travel — Mansion"), FindMarkerPos(TEXT("CL_Spawn_TravelMansion"), FVector(-2620.f, -7250.f, 0.f)), 0.f, FName(TEXT("CL_Travel_Mansion")));
	SpawnStationAt(ECartelStationKind::FastTravelSign, TEXT("Fast Travel — Airport"), FindMarkerPos(TEXT("CL_Spawn_TravelAirport"), FVector(5200.f, 1200.f, 0.f)), 0.f, FName(TEXT("CL_Travel_Airport")));

	// Derive world bounds from actual spawned stations so driving, traffic & minimap adapt to ANY map (incl. Downtown West!)
	RecomputeWorldBounds(World);
	ApplyMoodyExposureSettings(World);

	const FVector FleetCenter = (WorldMinBounds + WorldMaxBounds) * 0.5f;
	auto SpawnFleetVehicle = [&](ECartelVehicleKind Kind, const TCHAR* Folder, const TCHAR* Label, const FVector& SpawnPos, float Yaw, const TArray<FVector>& Route, float Speed) {
		FActorSpawnParameters CarParams;
		CarParams.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		const FVector GroundPos = FCartelRealAssets::SnapPointToGround(World, SpawnPos, SpawnPos.Z) + FVector(0.f, 0.f, 2.f);
		if (ACartelVehicle* Veh = World->SpawnActor<ACartelVehicle>(GroundPos, FRotator(0.f, Yaw, 0.f), CarParams))
		{
			Veh->ConfigureVehicle(Kind, Folder, Label, Route, Speed);
		}
	};

	// Player starter vehicle (exact user-confirmed vehicle06_Car)
	const FVector RawCarPos = FindMarkerPos(TEXT("CL_Spawn_PlayerCar"), FVector(-340.f, -450.f, 2.f));
	SpawnFleetVehicle(ECartelVehicleKind::PlayerSedan, TEXT("vehicle06_Car"), TEXT("Street Sedan"), RawCarPos, 90.f, {}, 0.f);

	// Ambient cruising city fleet locked to paved CL_RoadLoop_* markers emitted by build_cartel_life_world.py
	struct FRoadMarkerPair { int32 Index = 0; FVector Pos = FVector::ZeroVector; };
	TArray<FRoadMarkerPair> DiscoveredRoadPts;
	for (AActor* M : Markers)
	{
		if (!M) continue;
		for (const FName& T : M->Tags)
		{
			const FString TagStr = T.ToString();
			if (TagStr.StartsWith(TEXT("CL_RoadLoop_")))
			{
				const FString NumStr = TagStr.Mid(12);
				const int32 Idx = NumStr.IsNumeric() ? FCString::Atoi(*NumStr) : DiscoveredRoadPts.Num();
				DiscoveredRoadPts.Add({ Idx, M->GetActorLocation() });
				break;
			}
		}
	}
	DiscoveredRoadPts.Sort([](const FRoadMarkerPair& A, const FRoadMarkerPair& B) { return A.Index < B.Index; });

	TArray<FVector> PrimaryRoadLoop;
	for (const FRoadMarkerPair& Pair : DiscoveredRoadPts)
	{
		PrimaryRoadLoop.Add(Pair.Pos);
	}
	if (PrimaryRoadLoop.Num() < 3)
	{
		PrimaryRoadLoop = {
			FleetCenter + FVector(-1400.f, -2400.f, 0.f),
			FleetCenter + FVector(-1400.f,  2400.f, 0.f),
			FleetCenter + FVector( 1400.f,  2400.f, 0.f),
			FleetCenter + FVector( 1400.f, -2400.f, 0.f),
		};
	}

	auto BuildLaneLoop = [](const TArray<FVector>& BaseLoop, float LaneOffset, bool bReverse, int32 StartIdx) -> TArray<FVector> {
		const int32 N = BaseLoop.Num();
		if (N == 0) return {};
		TArray<FVector> Ordered;
		Ordered.Reserve(N);
		for (int32 i = 0; i < N; ++i)
		{
			const int32 SrcIdx = bReverse
				? ((StartIdx - i) % N + N) % N
				: (StartIdx + i) % N;
			const int32 NextIdx = bReverse
				? ((StartIdx - i - 1) % N + N) % N
				: (StartIdx + i + 1) % N;
			FVector Dir = BaseLoop[NextIdx] - BaseLoop[SrcIdx];
			Dir.Z = 0.f;
			if (!Dir.Normalize()) Dir = FVector(1.f, 0.f, 0.f);
			const FVector Right(-Dir.Y, Dir.X, 0.f);
			Ordered.Add(BaseLoop[SrcIdx] + Right * LaneOffset);
		}
		return Ordered;
	};

	auto InitialYawForLoop = [](const TArray<FVector>& Loop) -> float {
		if (Loop.Num() < 2) return 0.f;
		FVector Dir = Loop[1] - Loop[0];
		Dir.Z = 0.f;
		return Dir.IsNearlyZero() ? 0.f : Dir.Rotation().Yaw;
	};

	const int32 RN = PrimaryRoadLoop.Num();
	const TArray<FVector> LaneA0 = BuildLaneLoop(PrimaryRoadLoop,  160.f, false, 0);
	const TArray<FVector> LaneA1 = BuildLaneLoop(PrimaryRoadLoop,  160.f, false, RN / 2);
	const TArray<FVector> LaneB0 = BuildLaneLoop(PrimaryRoadLoop, -160.f, true,  RN / 4);
	const TArray<FVector> LaneB1 = BuildLaneLoop(PrimaryRoadLoop, -160.f, true,  (RN * 3) / 4);
	const TArray<FVector> LaneC0 = BuildLaneLoop(PrimaryRoadLoop,  210.f, false, RN / 3);
	const TArray<FVector> LaneP0 = BuildLaneLoop(PrimaryRoadLoop, -210.f, true,  0);

	SpawnFleetVehicle(ECartelVehicleKind::CityCoach,     TEXT("vehicle10_Bus"),   TEXT("City Coach"),     LaneA0[0], InitialYawForLoop(LaneA0), LaneA0, 290.f);
	SpawnFleetVehicle(ECartelVehicleKind::CargoVan,      TEXT("vehicle01_Van"),   TEXT("Cargo Van"),      LaneB0[0], InitialYawForLoop(LaneB0), LaneB0, 360.f);
	SpawnFleetVehicle(ECartelVehicleKind::FreightLorry,  TEXT("vehicle04_Truck"), TEXT("Freight Lorry"),  LaneA1[0], InitialYawForLoop(LaneA1), LaneA1, 250.f);
	SpawnFleetVehicle(ECartelVehicleKind::TrashTruck,    TEXT("vehicle11_Truck"), TEXT("Trash Truck"),    LaneB1[0], InitialYawForLoop(LaneB1), LaneB1, 230.f);
	SpawnFleetVehicle(ECartelVehicleKind::TrafficCar,    TEXT("vehicle05_Car"),   TEXT("City Sedan"),     LaneC0[0], InitialYawForLoop(LaneC0), LaneC0, 420.f);
	SpawnFleetVehicle(ECartelVehicleKind::PoliceCruiser, TEXT("vehicle02_Car"),   TEXT("Police Cruiser"), LaneP0[0], InitialYawForLoop(LaneP0), LaneP0, 400.f);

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
	// Corrupt Cop / Bribe Contact (wipe Heat or bail out busted crew)
	SpawnNpcAt(ECartelNpcRole::CorruptCop, TEXT("Sgt. Morales"), { FMath::Lerp(ExchangePos, LaundroPos, 0.45) + FVector(-260.f, 140.f, 0.f) }, -1);

	// Roaming Pedestrians (10 diverse citizens: 6 women + 4 men; rob for clean cash or sell bags)
	const TArray<FString> PedNames = {
		TEXT("Marcus"), TEXT("Elena"), TEXT("Samir"), TEXT("Tina"), TEXT("Owen"),
		TEXT("Priya"), TEXT("Maya"), TEXT("Sofia"), TEXT("Chloe"), TEXT("Amara")
	};
	for (int32 i = 0; i < PedNames.Num(); ++i)
	{
		const float Angle = static_cast<float>(i) * (2.f * PI / static_cast<float>(PedNames.Num()));
		const float RadiusA = (i % 2 == 0) ? 780.f : 1120.f;
		const float RadiusB = (i % 2 == 0) ? 1480.f : 1780.f;
		const FVector P0 = CenterPt + FVector(FMath::Cos(Angle) * RadiusA, FMath::Sin(Angle) * RadiusA, 0.f);
		const FVector P1 = CenterPt + FVector(FMath::Cos(Angle + 1.05f) * RadiusB, FMath::Sin(Angle + 1.05f) * RadiusB, 0.f);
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
	if (ZoneName == TEXT("MainCity") || ZoneName == TEXT("Apartment")) { TargetKind = ECartelStationKind::ApartmentBed; Fallback = FVector(-2250.f, 0.f, 110.f); }
	else if (ZoneName == TEXT("Alley")) { TargetKind = ECartelStationKind::DeadDrop; Fallback = FVector(1800.f, -6400.f, 110.f); }
	else if (ZoneName == TEXT("Exchange")) { TargetKind = ECartelStationKind::StreetExchange; Fallback = FVector(-1450.f, 3200.f, 110.f); }
	else if (ZoneName == TEXT("Laundromat")) { TargetKind = ECartelStationKind::LaundromatBuySign; Fallback = FVector(1920.f, -1120.f, 110.f); }
	else if (ZoneName == TEXT("GrowHouse")) { TargetKind = ECartelStationKind::GrowHouseSign; Fallback = FVector(2960.f, 6560.f, 110.f); }
	else if (ZoneName == TEXT("Warehouse") || ZoneName == TEXT("Warehouses")) { TargetKind = ECartelStationKind::WarehouseSign; Fallback = FVector(-2460.f, 7120.f, 110.f); }
	else if (ZoneName == TEXT("Mansion")) { TargetKind = ECartelStationKind::MansionSign; Fallback = FVector(-2860.f, -7520.f, 110.f); }
	else if (ZoneName == TEXT("Airport"))
	{
		if (World)
		{
			TArray<AActor*> Stations;
			UGameplayStatics::GetAllActorsOfClass(World, ACartelStation::StaticClass(), Stations);
			for (AActor* A : Stations)
			{
				if (A && A->Tags.Contains(FName(TEXT("CL_Travel_Airport"))))
				{
					return A->GetActorLocation() + FVector(180.f, 0.f, 108.f);
				}
			}
		}
		return FVector(5200.f, 1200.f, 110.f);
	}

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

		// Gentle passive Heat cooling when laying low inside safe zone or dumpster
		if (State.Heat > 0.0 && CachedWorld.IsValid())
		{
			if (ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(CachedWorld.Get(), 0)))
			{
				if (Player->IsHiddenInSpot() || IsPointInsideSafeZone(Player->GetActorLocation(), false))
				{
					State.Heat = FMath::Max(0.0, State.Heat - DeltaTime * (Player->IsHiddenInSpot() ? 0.55 : 0.25));
				}
			}
		}

		// Persistent silent auto-save every 45s
		AutoSaveTimerSeconds += DeltaTime;
		if (AutoSaveTimerSeconds >= 45.0)
		{
			AutoSaveTimerSeconds = 0.0;
			SaveSlot(State.ActiveSaveSlot, true);
		}
	}

	UpdateObjectiveBeacon();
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
			if (Npc->GetDisplayName().Contains(TEXT("Kieran"))) bShow = (State.bCrewLookoutHired || State.bOwnsLaundromat) && !State.bCrewLookoutBusted;
			else if (Npc->GetDisplayName().Contains(TEXT("Dante"))) bShow = State.bCrewPackerHired && !State.bCrewPackerBusted;
			else if (Npc->GetDisplayName().Contains(TEXT("Sasha"))) bShow = State.bCrewRunnerHired && !State.bCrewRunnerBusted;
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
	ApplyPlotBannerVisuals();
	SyncPlotGuardActors();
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

	case ECartelStationKind::ErrandBoard:
	case ECartelStationKind::FastTravelSign:
		PhoneTabIndex = 3;
		bPhoneOpen = true;
		bHelpOpen = false;
		bDevOpen = false;
		bSettingsOpen = false;
		bDealOpen = false;
		bVictoryOpen = false;
		SyncPlayerInputMode();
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
	else if (Npc->GetRole() == ECartelNpcRole::CorruptCop)
	{
		BribeCorruptCop();
		return;
	}
	else if (Npc->GetRole() == ECartelNpcRole::Pedestrian)
	{
		FCartelCitizenProfile* ProfilePtr = nullptr;
		for (FCartelCitizenProfile& C : State.AvailableCitizens)
		{
			if (C.Name.Equals(Npc->GetDisplayName(), ESearchCase::IgnoreCase))
			{
				ProfilePtr = &C;
				break;
			}
		}

		if (State.BaggedUnits >= 1)
		{
			// Street sale to any pedestrian (benefits from WealthTier, Market Demand Spikes, Broker multiplier & Night Market event!)
			const double PurityMult = (State.MixPurity >= 85.0) ? 1.15 : (State.MixPurity >= 72.0 ? 1.0 : 0.85);
			const double CharismaMult = 1.0 + FMath::Min(State.CharismaStat - 10, 40) * 0.015;
			const double MarketMult = GetMarketMultiplierForSale(TEXT("Street Corner"), State.ActiveStrain);
			const double EventMult = State.ActiveEventTitle.Contains(TEXT("Market Rush")) ? 1.20 : 1.0;
			const double BrokerMult = GetTotalBrokerDealMultiplier();
			double WealthMult = 1.0;
			if (ProfilePtr)
			{
				switch (ProfilePtr->WealthTier)
				{
				case ECartelWealthTier::Destitute: WealthMult = 0.70; break;
				case ECartelWealthTier::Poor: WealthMult = 0.85; break;
				case ECartelWealthTier::WorkingClass: WealthMult = 1.00; break;
				case ECartelWealthTier::MiddleClass: WealthMult = 1.18; break;
				case ECartelWealthTier::Wealthy: WealthMult = 1.40; break;
				case ECartelWealthTier::Elite: WealthMult = 1.65; break;
				case ECartelWealthTier::Tycoon: WealthMult = 2.00; break;
				}
			}
			const int32 FinalPayout = static_cast<int32>(FMath::RoundToInt(FMath::FRandRange(120.0, 165.0) * PurityMult * CharismaMult * MarketMult * EventMult * BrokerMult * WealthMult));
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
			const FString TierTag = ProfilePtr ? FString::Printf(TEXT(" [%s]"), *GetWealthTierLabel(ProfilePtr->WealthTier)) : TEXT("");
			const FString BonusTag = MarketMult > 1.01 ? TEXT(" [+35% SPIKE!]") : (EventMult > 1.01 ? TEXT(" [Rush +20%]") : TEXT(""));
			LogActivity(FString::Printf(TEXT("Sold 1 bag to %s%s for %s Dirty%s."), *Npc->GetDisplayName(), *TierTag, *FormatMoney(FinalPayout), *BonusTag), ECartelToastTone::Success);
			PushToast(TEXT("Street Sale!"), FString::Printf(TEXT("Sold 1 bag to %s%s for +%s Dirty%s (Charisma %d)."), *Npc->GetDisplayName(), *TierTag, *FormatMoney(FinalPayout), *BonusTag, State.CharismaStat), ECartelToastTone::Success, 4.0);
		}
		else
		{
			if (ProfilePtr && ProfilePtr->bRobbedToday)
			{
				PushToast(TEXT("Already Robbed Today"), FString::Printf(TEXT("%s has nothing left today. Fresh citizens arrive overnight."), *Npc->GetDisplayName()), ECartelToastTone::Info, 3.5);
				return;
			}
			const int32 TargetDefense = ProfilePtr ? (ProfilePtr->Protection + ProfilePtr->Weapons / 2 + ProfilePtr->Level * 2) : 14;
			const int32 BodyguardBonus = GetTotalBodyguardPower();
			const int32 PlayerAttack = 58 + (State.StealthStat - 10) * 2 + (State.CombatStat - 10) + State.WeaponTier * 6 + BodyguardBonus;
			const int32 SuccessChance = FMath::Clamp(PlayerAttack - TargetDefense / 2, 22, 95);
			const int32 Roll = FMath::RandRange(1, 100);
			const ECartelWealthTier Tier = ProfilePtr ? ProfilePtr->WealthTier : ECartelWealthTier::WorkingClass;
			const double HeatScale = (Tier >= ECartelWealthTier::Elite) ? 2.1 : (Tier == ECartelWealthTier::Wealthy ? 1.55 : 1.0);
			if (Roll <= SuccessChance)
			{
				const int32 MinLoot = ProfilePtr ? ProfilePtr->MinRobCash : 0;
				const int32 MaxLoot = ProfilePtr ? ProfilePtr->MaxRobCash : 140;
				const int32 Loot = FMath::RandRange(MinLoot, MaxLoot);
				if (ProfilePtr) ProfilePtr->bRobbedToday = true;
				State.CashClean += Loot;
				State.PedestriansRobbed += 1;
				State.StealthStat = FMath::Min(100, State.StealthStat + 1);
				State.Heat = FMath::Min(100.0, State.Heat + 6.0 * HeatScale * GetHeatMultiplier());
				State.Suspicion = FMath::Min(100.0, State.Suspicion + 16.0 * HeatScale);
				PlayCartelSfx(TEXT("deal"));
				const FString TierStr = GetWealthTierLabel(Tier);
				if (Loot == 0)
				{
					LogActivity(FString::Printf(TEXT("Robbed %s [%s] — empty pockets ($0)!"), *Npc->GetDisplayName(), *TierStr), ECartelToastTone::Warning);
					PushToast(TEXT("Empty Pockets ($0)!"), FString::Printf(TEXT("%s [%s] was broke! Aim for richer targets or boost Stealth."), *Npc->GetDisplayName(), *TierStr), ECartelToastTone::Warning, 4.5);
				}
				else
				{
					LogActivity(FString::Printf(TEXT("Robbed %s [%s] for %s Clean (%d%% odds)."), *Npc->GetDisplayName(), *TierStr, *FormatMoney(Loot), SuccessChance), ECartelToastTone::Success);
					PushToast(TEXT("Clean Cash Snatched!"), FString::Printf(TEXT("+%s Clean from %s [%s]! (%d%% odds | Target Prot %d)"), *FormatMoney(Loot), *Npc->GetDisplayName(), *TierStr, SuccessChance, ProfilePtr ? ProfilePtr->Protection : 10), ECartelToastTone::Success, 4.5);
				}
			}
			else
			{
				const int32 LossBase = (Tier >= ECartelWealthTier::Wealthy) ? 85 : 30;
				const int32 Loss = FMath::Min(State.CashClean, FMath::RandRange(10, LossBase));
				State.CashClean -= Loss;
				State.CombatStat = FMath::Min(100, State.CombatStat + 1);
				State.Heat = FMath::Min(100.0, State.Heat + 9.5 * HeatScale * GetHeatMultiplier());
				State.Suspicion = FMath::Min(100.0, State.Suspicion + 30.0 * HeatScale);
				PlayCartelSfx(TEXT("fail"));
				LogActivity(FString::Printf(TEXT("Robbery on %s [%s] failed! Security fought back (-$%d)."), *Npc->GetDisplayName(), *GetWealthTierLabel(Tier), Loss), ECartelToastTone::Error);
				PushToast(TEXT("Target Fought Back!"), FString::Printf(TEXT("Overpowered (%d%% odds)! Lost $%d & raised Heat (Combat +1)."), SuccessChance, Loss), ECartelToastTone::Error, 4.5);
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
	const double MarketMult = GetMarketMultiplierForSale(O.SpotHint, State.ActiveStrain);
	const double OfferMult = (OfferTier == 2) ? 1.30 : (OfferTier == 1 ? 1.15 : 1.0);

	// Acceptance probability rises with Loyalty, Purity, and matching preferred strain
	int32 AcceptChance = 100;
	if (OfferTier == 1) AcceptChance = FMath::Clamp(58 + Loyalty * 6 + (bMatchedStrain ? 18 : 0) + (State.MixPurity >= 85.0 ? 12 : 0), 30, 96);
	if (OfferTier == 2) AcceptChance = FMath::Clamp(32 + Loyalty * 6 + (bMatchedStrain ? 20 : 0) + (State.MixPurity >= 85.0 ? 10 : 0), 15, 86);
	const int32 Roll = FMath::RandRange(1, 100);

	if (Roll <= AcceptChance)
	{
		const int32 FinalPayout = static_cast<int32>(FMath::RoundToInt(static_cast<double>(O.PayoutDirty) * StrainMult * PrefMult * LoyaltyMult * PurityMult * MarketMult * OfferMult));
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
		const FString SpikeNote = MarketMult > 1.01 ? TEXT(" [+35% DEMAND SPIKE!]") : TEXT("");
		LogActivity(FString::Printf(TEXT("Sold %d %s bag(s) to %s for %s Dirty (%d%% purity%s%s)."), O.BagsWanted, *GetStrainLabel(State.ActiveStrain), *O.BuyerName, *FormatMoney(FinalPayout), PurityPct, bMatchedStrain ? TEXT(", PREFERRED!") : TEXT(""), *SpikeNote), ECartelToastTone::Success);
		PushToast(TEXT("Deal Accepted!"), FString::Printf(TEXT("+%s Dirty from %s! Loyalty Lv%d%s%s"), *FormatMoney(FinalPayout), *O.BuyerName, GetBuyerLoyalty(O.BuyerName), bMatchedStrain ? TEXT(" (Strain +15%)") : TEXT(""), *SpikeNote), ECartelToastTone::Success, 4.5);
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
	int32& Standing = bAlley ? State.RedlineStanding : State.JackalsStanding;
	const FString Name = bAlley ? TEXT("Alley Turf (Redline)") : TEXT("North Block (Iron Jackals)");
	const int32 BribeCost = GetTurfBribeCost(TurfKey);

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
		Standing = FMath::Clamp(Standing + 20, 0, 100);
		State.Reputation += 2;
		ApplyCashPalletVisibility();
		ApplyCrewVisibility();
		ApplyTurfVisuals();
		SaveSlot(State.ActiveSaveSlot, true);
		LogActivity(FString::Printf(TEXT("Bought out %s for %s Dirty (+20 Standing, +$350/day tribute)."), *Name, *FormatMoney(BribeCost)), ECartelToastTone::Success);
		PushToast(TEXT("Turf Claimed!"), FString::Printf(TEXT("%s is now yours! +$350 Dirty every morning."), *Name), ECartelToastTone::Success, 5.0);
	}
	else
	{
		const int32 Power = State.Reputation + State.SecurityLevel * 3 + (State.bCrewLookoutHired && !State.bCrewLookoutBusted ? 2 : 0) + (State.bCrewRunnerHired && !State.bCrewRunnerBusted ? 2 : 0);
		const int32 Needed = bAlley ? 8 : 13;
		Standing = FMath::Clamp(Standing - 25, 0, 100);
		if (Power >= Needed)
		{
			bOwned = true;
			State.Reputation += 3;
			State.Heat = FMath::Min(100.0, State.Heat + 14.0 * GetHeatMultiplier());
			ApplyCrewVisibility();
			ApplyTurfVisuals();
			SaveSlot(State.ActiveSaveSlot, true);
			LogActivity(FString::Printf(TEXT("Won Turf War for %s! Standing -25, Heat rising."), *Name), ECartelToastTone::Success);
			PushToast(TEXT("TURF WON!"), FString::Printf(TEXT("Rivals fled %s! +$350 Dirty tribute every morning."), *Name), ECartelToastTone::Success, 5.5);
		}
		else
		{
			State.Heat = FMath::Min(100.0, State.Heat + 10.0 * GetHeatMultiplier());
			State.CashDirty = FMath::Max(0, State.CashDirty - 250);
			PushToast(TEXT("Turf Push Repelled!"), FString::Printf(TEXT("Need higher power (%d/%d). Upgrade Security, hire Crew, negotiate a Truce, or bribe for %s."), Power, Needed, *FormatMoney(BribeCost)), ECartelToastTone::Error, 5.5);
		}
	}
	BumpRevision();
}

void UCartelGameSubsystem::NegotiateTruce(const FString& FactionKey)
{
	const bool bRedline = (FactionKey == TEXT("Alley") || FactionKey == TEXT("Redline"));
	const FString Name = bRedline ? TEXT("Redline Syndicate") : TEXT("Iron Jackals");
	int32& Standing = bRedline ? State.RedlineStanding : State.JackalsStanding;
	int32& TruceDays = bRedline ? State.RedlineTruceDays : State.JackalsTruceDays;
	const int32 Cost = 500;

	if (State.CashClean < Cost && State.CashDirty < Cost)
	{
		PushToast(TEXT("Need $500 Cash"), FString::Printf(TEXT("A 3-day truce with %s costs $500 Clean or Dirty."), *Name), ECartelToastTone::Warning, 4.0);
		return;
	}
	if (State.CashClean >= Cost) State.CashClean -= Cost;
	else State.CashDirty -= Cost;

	TruceDays = 3;
	Standing = FMath::Clamp(Standing + 15, 0, 100);
	State.Heat = FMath::Max(0.0, State.Heat - 8.0);
	State.BribesPaidCount += 1;
	PlayCartelSfx(TEXT("deal"));
	LogActivity(FString::Printf(TEXT("Signed 3-day truce with %s ($500, Standing now %d/100)."), *Name, Standing), ECartelToastTone::Success);
	PushToast(TEXT("Truce Signed!"), FString::Printf(TEXT("%s truce active for 3 days! Standing %d/100 (-8%% Heat). Reach 70 for 25%% buyout discount."), *Name, Standing), ECartelToastTone::Success, 4.5);
	BumpRevision();
}

void UCartelGameSubsystem::BribeCorruptCop()
{
	if (State.Heat <= 0.5 && State.Suspicion <= 0.5)
	{
		PushToast(TEXT("Sgt. Morales"), TEXT("Your sheet is clean! No Wanted Stars to wipe right now."), ECartelToastTone::Info, 3.5);
		return;
	}
	const int32 Cost = GetHeatBribeCost();
	if (State.CashClean < Cost)
	{
		PushToast(TEXT("Sgt. Morales"), FString::Printf(TEXT("Wiping %s takes %s Clean Cash (you have %s). Run errands or launder cash!"), *GetWantedStarsString(), *FormatMoney(Cost), *FormatMoney(State.CashClean)), ECartelToastTone::Warning, 4.5);
		return;
	}
	State.CashClean -= Cost;
	State.Heat = 0.0;
	State.Suspicion = 0.0;
	State.BribesPaidCount += 1;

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

	PlayCartelSfx(TEXT("wash"));
	SaveSlot(State.ActiveSaveSlot, true);
	LogActivity(FString::Printf(TEXT("Bribed Sgt. Morales (%s Clean) — Wanted Stars & Heat wiped to 0."), *FormatMoney(Cost)), ECartelToastTone::Success);
	PushToast(TEXT("Records Erased!"), FString::Printf(TEXT("Paid Sgt. Morales %s Clean. Heat & Wanted Stars cleared!"), *FormatMoney(Cost)), ECartelToastTone::Success, 4.5);
	BumpRevision();
}

void UCartelGameSubsystem::BailOutCrewMember(const FString& RoleKey)
{
	bool* BustedFlag = nullptr;
	FString Label;
	if (RoleKey == TEXT("Lookout") && State.bCrewLookoutBusted) { BustedFlag = &State.bCrewLookoutBusted; Label = TEXT("Kieran (Lookout)"); }
	else if (RoleKey == TEXT("Packer") && State.bCrewPackerBusted) { BustedFlag = &State.bCrewPackerBusted; Label = TEXT("Dante (Packer)"); }
	else if (RoleKey == TEXT("Runner") && State.bCrewRunnerBusted) { BustedFlag = &State.bCrewRunnerBusted; Label = TEXT("Sasha (Runner)"); }
	else if (RoleKey == TEXT("Any"))
	{
		if (State.bCrewLookoutBusted) { BustedFlag = &State.bCrewLookoutBusted; Label = TEXT("Kieran (Lookout)"); }
		else if (State.bCrewPackerBusted) { BustedFlag = &State.bCrewPackerBusted; Label = TEXT("Dante (Packer)"); }
		else if (State.bCrewRunnerBusted) { BustedFlag = &State.bCrewRunnerBusted; Label = TEXT("Sasha (Runner)"); }
	}
	if (!BustedFlag)
	{
		PushToast(TEXT("All Crew Free"), TEXT("No crew members are currently busted!"), ECartelToastTone::Info, 3.0);
		return;
	}
	const int32 Cost = GetCrewBailCost();
	if (State.CashClean < Cost)
	{
		PushToast(TEXT("Need Clean Cash"), FString::Printf(TEXT("Bailing out %s costs %s Clean Cash."), *Label, *FormatMoney(Cost)), ECartelToastTone::Warning, 4.0);
		return;
	}
	State.CashClean -= Cost;
	*BustedFlag = false;
	State.CrewMorale = FMath::Clamp(State.CrewMorale + 15, 0, 100);
	State.BribesPaidCount += 1;
	ApplyCrewVisibility();
	SaveSlot(State.ActiveSaveSlot, true);
	LogActivity(FString::Printf(TEXT("Bailed out %s for %s Clean Cash (+15 Morale)."), *Label, *FormatMoney(Cost)), ECartelToastTone::Success);
	PushToast(TEXT("Crew Released!"), FString::Printf(TEXT("%s is back on the streets!"), *Label), ECartelToastTone::Success, 4.5);
	BumpRevision();
}

void UCartelGameSubsystem::BoostCrewMorale()
{
	const int32 Cost = 200;
	if (State.CashClean < Cost)
	{
		PushToast(TEXT("Need $200 Clean"), TEXT("Team bonuses require $200 Clean Cash."), ECartelToastTone::Warning, 3.0);
		return;
	}
	State.CashClean -= Cost;
	State.CrewMorale = FMath::Clamp(State.CrewMorale + 25, 0, 100);
	LogActivity(FString::Printf(TEXT("Paid crew bonus ($200 Clean) — Morale now %d%%."), State.CrewMorale), ECartelToastTone::Success);
	PushToast(TEXT("Crew Morale Boosted!"), FString::Printf(TEXT("Morale is now %d%% (70%%+ grants +1 overnight bonus output!)."), State.CrewMorale), ECartelToastTone::Success, 4.0);
	BumpRevision();
}

void UCartelGameSubsystem::RunStreetErrand(const FString& ErrandKey)
{
	if (State.ErrandsCompletedToday >= 3)
	{
		PushToast(TEXT("Errands Done Today"), TEXT("3/3 odd jobs completed! Sleep at your Apartment Bed for fresh jobs tomorrow."), ECartelToastTone::Info, 4.0);
		return;
	}
	int32 PayClean = 85;
	double HeatDelta = 0.0;
	FString Label = TEXT("Corner Lookout");
	if (ErrandKey == TEXT("Courier"))
	{
		PayClean = 120;
		HeatDelta = 1.0;
		Label = TEXT("Bodega Courier Run");
		State.CharismaStat = FMath::Min(100, State.CharismaStat + 1);
	}
	else if (ErrandKey == TEXT("Repair"))
	{
		PayClean = 160;
		HeatDelta = 0.0;
		Label = TEXT("Washer Repair Gig");
		if ((State.TotalErrandsCompleted % 2) == 1) State.Reputation += 1;
	}
	else
	{
		State.StealthStat = FMath::Min(100, State.StealthStat + 1);
	}

	State.CashClean += PayClean;
	State.ErrandsCompletedToday += 1;
	State.TotalErrandsCompleted += 1;
	State.Heat = FMath::Clamp(State.Heat + HeatDelta, 0.0, 100.0);
	State.Suspicion = FMath::Max(0.0, State.Suspicion - 15.0);
	PlayCartelSfx(TEXT("deal"));
	LogActivity(FString::Printf(TEXT("Errand '%s' done -> +%s Clean (%d/3 today)."), *Label, *FormatMoney(PayClean), State.ErrandsCompletedToday), ECartelToastTone::Success);
	PushToast(TEXT("Odd Job Complete!"), FString::Printf(TEXT("+%s Clean from %s (%d/3 today). Buy Raw from Trey at $60+!"), *FormatMoney(PayClean), *Label, State.ErrandsCompletedToday), ECartelToastTone::Success, 4.5);
	BumpRevision();
}

void UCartelGameSubsystem::BuyAirportAsset(const FString& AssetKey)
{
	if (AssetKey == TEXT("Hangar"))
	{
		if (State.bOwnsAirport) { PushToast(TEXT("Airport Owned"), TEXT("You already own the Regional Airfield Hangar!"), ECartelToastTone::Info, 3.0); return; }
		const int32 Cost = 45000;
		if (State.CashClean < Cost) { PushToast(TEXT("Need $45,000 Clean"), TEXT("Save Clean Cash to buy the Regional Airfield Hangar."), ECartelToastTone::Warning, 4.0); return; }
		State.CashClean -= Cost;
		State.bOwnsAirport = true;
		State.Reputation += 8;
		SaveSlot(State.ActiveSaveSlot, true);
		LogActivity(TEXT("Purchased Regional Airfield Hangar ($45,000 Clean)!"), ECartelToastTone::Success);
		PushToast(TEXT("Airfield Acquired!"), TEXT("Now buy a Bush Plane ($25k Clean) to unlock overseas bulk runs!"), ECartelToastTone::Success, 5.0);
	}
	else if (AssetKey == TEXT("Plane"))
	{
		if (!State.bOwnsAirport) { PushToast(TEXT("Buy Hangar First"), TEXT("Own the Airfield Hangar ($45k Clean) before buying a plane."), ECartelToastTone::Warning, 3.5); return; }
		if (State.bOwnsPlane) { PushToast(TEXT("Plane Ready"), TEXT("Your Bush Plane is fueled and ready in the hangar!"), ECartelToastTone::Info, 3.0); return; }
		const int32 Cost = 25000;
		if (State.CashClean < Cost) { PushToast(TEXT("Need $25,000 Clean"), TEXT("The Bush Plane costs $25,000 Clean Cash."), ECartelToastTone::Warning, 4.0); return; }
		State.CashClean -= Cost;
		State.bOwnsPlane = true;
		State.Reputation += 6;
		SaveSlot(State.ActiveSaveSlot, true);
		LogActivity(TEXT("Purchased Bush Plane ($25,000 Clean)! Overseas bulk smuggling unlocked."), ECartelToastTone::Success);
		PushToast(TEXT("Plane Ready!"), TEXT("Launch Overseas Run (5 Bags -> $1,850 Dirty) once per day!"), ECartelToastTone::Success, 5.0);
	}
	BumpRevision();
}

void UCartelGameSubsystem::RunOverseasSmuggling()
{
	if (!State.bOwnsAirport || !State.bOwnsPlane)
	{
		PushToast(TEXT("Plane Locked"), TEXT("Buy both the Airfield Hangar ($45k) and Bush Plane ($25k) in Phone [Tab]."), ECartelToastTone::Warning, 4.0);
		return;
	}
	if (State.bSmugglingRunDoneToday)
	{
		PushToast(TEXT("Flight On Cooldown"), TEXT("Already flew today! Sleep until tomorrow for the next overseas run."), ECartelToastTone::Info, 3.5);
		return;
	}
	if (State.BaggedUnits < 5)
	{
		PushToast(TEXT("Need 5 Bags"), TEXT("Pack at least 5 Bags to load onto the overseas cargo flight."), ECartelToastTone::Warning, 3.5);
		return;
	}
	State.BaggedUnits -= 5;
	State.bSmugglingRunDoneToday = true;
	const int32 Payout = 1850 + FMath::Min(State.Reputation * 20, 600);
	State.CashDirty += Payout;
	State.TotalDirtyEarned += Payout;
	State.CompletedDeals += 1;
	State.Heat = FMath::Min(100.0, State.Heat + 16.0 * GetHeatMultiplier());
	ApplyCashPalletVisibility();
	SaveSlot(State.ActiveSaveSlot, true);
	LogActivity(FString::Printf(TEXT("Overseas flight cleared! Delivered 5 Bags for %s Dirty."), *FormatMoney(Payout)), ECartelToastTone::Success);
	PushToast(TEXT("Overseas Delivery!"), FString::Printf(TEXT("+%s Dirty wired from abroad! Watch your Wanted Stars."), *FormatMoney(Payout)), ECartelToastTone::Success, 5.0);
	BumpRevision();
}

void UCartelGameSubsystem::FastTravelToZone(const FString& ZoneName)
{
	FString Normalized = ZoneName;
	FString TargetMap;
	if (ZoneName == TEXT("MainCity") || ZoneName == TEXT("Apartment")) { Normalized = TEXT("MainCity"); TargetMap = TEXT("L_CartelCity_Main"); }
	else if (ZoneName == TEXT("Warehouses") || ZoneName == TEXT("Warehouse")) { Normalized = TEXT("Warehouses"); TargetMap = TEXT("L_Cartel_Warehouses"); }
	else if (ZoneName == TEXT("Mansion")) { Normalized = TEXT("Mansion"); TargetMap = TEXT("L_Cartel_Mansion"); }
	else if (ZoneName == TEXT("Airport")) { Normalized = TEXT("Airport"); TargetMap = TEXT("L_Cartel_Airport"); }

	// Save current heat back into departing district, then switch active Heat to destination district!
	const FString PrevZone = State.CurrentZoneName;
	if (PrevZone == TEXT("Warehouses")) State.HeatWarehouses = State.Heat;
	else if (PrevZone == TEXT("Mansion")) State.HeatMansion = State.Heat;
	else if (PrevZone == TEXT("Airport")) State.HeatAirport = State.Heat;
	else State.HeatMainCity = State.Heat;

	State.CurrentZoneName = Normalized;
	State.Heat = GetDistrictHeat(Normalized);
	State.Suspicion = 0.0;
	SaveSlot(State.ActiveSaveSlot, true);

	if (!CachedWorld.IsValid()) return;
	const FString FullMapPkg = FString::Printf(TEXT("/Game/Maps/%s"), *TargetMap);
	const FString CurrentMapName = CachedWorld->GetMapName();
	if (!TargetMap.IsEmpty() && !CurrentMapName.Contains(TargetMap) && FPackageName::DoesPackageExist(FullMapPkg))
	{
		CloseAllDrawers();
		UGameplayStatics::OpenLevel(CachedWorld.Get(), FName(*FullMapPkg));
		return;
	}

	if (ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(CachedWorld.Get(), 0)))
	{
		Player->SetActorLocation(GetZoneLocation(Normalized));
	}
	CloseAllDrawers();
	PushToast(TEXT("Fast Traveled"), FString::Printf(TEXT("Arrived at %s (District Heat: %d%%, auto-saved)."), *Normalized, static_cast<int32>(FMath::RoundToInt(State.Heat))), ECartelToastTone::Info, 3.5);
	BumpRevision();
}

void UCartelGameSubsystem::RollDailyMarketAndEvent()
{
	const TArray<FString> Spots = { TEXT("Main Corner"), TEXT("North Sidewalk"), TEXT("Alley Entrance"), TEXT("All Streets") };
	const int32 StrainIdx = (State.Day * 2 + State.CompletedDeals) % 3;
	const int32 SpotIdx = (State.Day + State.Reputation) % Spots.Num();
	State.DemandSpikeStrain = static_cast<ECartelStrain>(StrainIdx);
	State.DemandSpikeNeighborhood = Spots[SpotIdx];
	State.DemandSpikeMultiplier = 1.35;
	State.MarketEventTitle = FString::Printf(TEXT("Shortage: %s +35%% @ %s"), *GetStrainLabel(State.DemandSpikeStrain), *State.DemandSpikeNeighborhood);

	const int32 EvIdx = State.Day % 4;
	if (EvIdx == 1) State.ActiveEventTitle = TEXT("Police Crackdown (+20% Susp)");
	else if (EvIdx == 2) State.ActiveEventTitle = TEXT("Night Market Rush (+20% Ped Sales)");
	else if (EvIdx == 3) State.ActiveEventTitle = TEXT("Supplier Surplus (+1 Free Drop)");
	else State.ActiveEventTitle = TEXT("Quiet Streets");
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
	const int32 StarsBeforeSleep = GetWantedStars();
	// Dynamic Heat Districts: active district cools -14, away districts cool -28!
	if (State.CurrentZoneName == TEXT("Warehouses")) State.HeatWarehouses = State.Heat;
	else if (State.CurrentZoneName == TEXT("Mansion")) State.HeatMansion = State.Heat;
	else if (State.CurrentZoneName == TEXT("Airport")) State.HeatAirport = State.Heat;
	else State.HeatMainCity = State.Heat;

	State.HeatMainCity = FMath::Max(0.0, State.HeatMainCity - (State.CurrentZoneName == TEXT("MainCity") ? 14.0 : 28.0));
	State.HeatWarehouses = FMath::Max(0.0, State.HeatWarehouses - (State.CurrentZoneName == TEXT("Warehouses") ? 14.0 : 28.0));
	State.HeatMansion = FMath::Max(0.0, State.HeatMansion - (State.CurrentZoneName == TEXT("Mansion") ? 14.0 : 28.0));
	State.HeatAirport = FMath::Max(0.0, State.HeatAirport - (State.CurrentZoneName == TEXT("Airport") ? 14.0 : 28.0));
	State.Heat = GetDistrictHeat(State.CurrentZoneName);
	State.ErrandsCompletedToday = 0;
	State.bSmugglingRunDoneToday = false;
	if (State.RedlineTruceDays > 0) State.RedlineTruceDays -= 1;
	if (State.JackalsTruceDays > 0) State.JackalsTruceDays -= 1;

	RollDailyMarketAndEvent();
	const int32 BonusDrop = State.ActiveEventTitle.Contains(TEXT("Surplus")) ? 1 : 0;
	State.DeadDropReadyUnits += 2 + BonusDrop; // Daily supplier starter sample so player never soft-locks

	// High Wanted Stars (4★+) risk arresting one active crew member overnight (bail out via Sgt. Morales!)
	FString BustNotice;
	if (StarsBeforeSleep >= 4 && !HasAnyBustedCrew())
	{
		if (State.bCrewRunnerHired) { State.bCrewRunnerBusted = true; BustNotice = TEXT(" Sasha BUSTED! Bail out in Phone."); }
		else if (State.bCrewPackerHired) { State.bCrewPackerBusted = true; BustNotice = TEXT(" Dante BUSTED! Bail out in Phone."); }
		else if (State.bCrewLookoutHired) { State.bCrewLookoutBusted = true; BustNotice = TEXT(" Kieran BUSTED! Bail out in Phone."); }
		if (!BustNotice.IsEmpty())
		{
			State.CrewMorale = FMath::Max(20, State.CrewMorale - 15);
			ApplyCrewVisibility();
		}
	}

	// Hostile rival skirmish if standing <= 20 and no truce active
	FString RivalNote;
	if ((!State.bTurfAlleyOwned && State.RedlineStanding <= 20 && State.RedlineTruceDays == 0) ||
		(!State.bTurfNorthOwned && State.JackalsStanding <= 20 && State.JackalsTruceDays == 0))
	{
		if (State.SecurityLevel < 2 && !State.bHasBodyguard && State.CashDirty >= 200)
		{
			State.CashDirty -= 200;
			RivalNote = TEXT(" Rival skirmish -$200!");
		}
	}

	// Automatic overnight wash at owned Laundromat / Mansion + Business Exec skill bonus!
	const int32 ExecWashBonus = GetTotalExecWashBonus();
	int32 AutoWashed = 0;
	if (State.bOwnsMansion && State.CashDirty >= 500)
	{
		AutoWashed = FMath::Min(State.CashDirty, 5000 + ExecWashBonus);
		const int32 CleanOut = static_cast<int32>(FMath::RoundToInt(static_cast<double>(AutoWashed) * 0.95));
		State.CashDirty -= AutoWashed;
		State.CashClean += CleanOut;
		State.TotalCashWashed += AutoWashed;
	}
	else if (State.bOwnsLaundromat && State.CashDirty >= 500)
	{
		AutoWashed = FMath::Min(State.CashDirty, 1500 + ExecWashBonus);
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

	// Active Crew overnight automation (+1 bonus output when Morale >= 70%!)
	const int32 MoraleBonus = State.CrewMorale >= 70 ? 1 : 0;
	int32 CrewPacked = 0;
	if (State.bCrewPackerHired && !State.bCrewPackerBusted && State.RawUnits > 0)
	{
		CrewPacked = FMath::Min(4 + MoraleBonus, State.RawUnits);
		State.RawUnits -= CrewPacked;
		State.BaggedUnits += CrewPacked;
	}
	int32 CrewSoldDirty = 0;
	if (State.bCrewRunnerHired && !State.bCrewRunnerBusted && State.BaggedUnits > 0)
	{
		const int32 Sold = FMath::Min(3 + MoraleBonus, State.BaggedUnits);
		State.BaggedUnits -= Sold;
		CrewSoldDirty = Sold * 165;
		State.CashDirty += CrewSoldDirty;
		State.TotalDirtyEarned += CrewSoldDirty;
		State.CompletedDeals += Sold;
	}

	// Recruited Roster overnight jobs (Packer, Runner, Broker, PlotGuard) + Loyalty checks
	int32 RosterPacked = 0;
	int32 RosterSoldDirty = 0;
	const double BrokerMult = GetTotalBrokerDealMultiplier();
	for (int32 i = State.RecruitedCrew.Num() - 1; i >= 0; --i)
	{
		FCartelCitizenProfile& R = State.RecruitedCrew[i];
		if (R.bBusted) continue;
		R.Hp = FMath::Min(R.MaxHp, R.Hp + 20);
		if (R.bCapturedFromRival && R.Loyalty < 55) R.bLoyaltyQuestActive = true;
		if (R.bCapturedFromRival && R.Loyalty < 45 && R.bLoyaltyQuestActive && FMath::RandRange(1, 100) <= 22)
		{
			State.BetrayalEventsCount += 1;
			AddDistrictHeat(State.CurrentZoneName, 14.0);
			LogActivity(FString::Printf(TEXT("INFORMANT LEAK! Ignored %s's Trust Quest (+14%% district heat)."), *R.Name), ECartelToastTone::Error);
		}
		if (R.bCapturedFromRival && R.Loyalty < 35 && FMath::RandRange(1, 100) <= 25)
		{
			LogActivity(FString::Printf(TEXT("%s defected due to low loyalty!"), *R.Name), ECartelToastTone::Warning);
			State.RecruitedCrew.RemoveAt(i);
			continue;
		}
		if (R.AssignedRole == ECartelRecruitRole::WarehousePacker && State.RawUnits > 0)
		{
			const int32 Cap = FMath::Clamp(1 + R.LogisticsSkill / 25, 1, 5);
			const int32 P = FMath::Min(Cap, State.RawUnits);
			State.RawUnits -= P;
			State.BaggedUnits += P;
			RosterPacked += P;
			R.LogisticsSkill = FMath::Min(100, R.LogisticsSkill + 1);
		}
		else if (R.AssignedRole == ECartelRecruitRole::StreetRunner && State.BaggedUnits > 0)
		{
			const int32 Cap = FMath::Clamp(1 + R.StreetSkill / 35, 1, 4);
			const int32 S = FMath::Min(Cap, State.BaggedUnits);
			State.BaggedUnits -= S;
			const int32 Pay = static_cast<int32>(FMath::RoundToInt(static_cast<double>(S * (135 + R.StreetSkill)) * BrokerMult));
			State.CashDirty += Pay;
			State.TotalDirtyEarned += Pay;
			RosterSoldDirty += Pay;
			R.StreetSkill = FMath::Min(100, R.StreetSkill + 1);
		}
	}

	// Turf daily tribute + Owned Takeover Plots income + Endless Rival Wave Incursions!
	int32 TurfIncome = GetTotalPlotIncomePerDay();
	if (State.bTurfAlleyOwned) TurfIncome += 350 + (State.RedlineStanding >= 70 ? 100 : 0);
	if (State.bTurfNorthOwned) TurfIncome += 350 + (State.JackalsStanding >= 70 ? 100 : 0);
	State.CashDirty += TurfIncome;
	State.TotalDirtyEarned += TurfIncome;

	// Refresh daily street citizens (keeping wealth tiers fresh) & spawn endless rival wave if needed
	RefreshAvailableCitizens();
	int32 TotalGuardProt = 0;
	for (const FCartelCitizenProfile& R : State.RecruitedCrew)
	{
		if (!R.bBusted && (R.AssignedRole == ECartelRecruitRole::PlotGuard || R.AssignedRole == ECartelRecruitRole::Bodyguard))
		{
			TotalGuardProt += R.Protection;
		}
	}
	FString RaidNote;
	for (FCartelTakeoverPlot& P : State.TakeoverPlots)
	{
		if (P.RaidCooldownDays > 0) { P.RaidCooldownDays -= 1; continue; }
		const int32 RaidChance = FMath::Max(0, 14 - P.SecurityUpgradeLevel * 4);
		if (P.OwnerFaction.Equals(TEXT("Player"), ESearchCase::IgnoreCase) && TotalGuardProt + P.SecurityUpgradeLevel * 22 < P.Tier * 18 && RaidChance > 0 && FMath::RandRange(1, 100) <= RaidChance)
		{
			P.OwnerFaction = TEXT("Iron Syndicate");
			P.SecurityUpgradeLevel = 0;
			P.GarrisonPower = 24 + State.RivalWaveNumber * 10 + P.Tier * 8;
			P.Defenders.Empty();
			for (int32 d = 0; d < FMath::Clamp(1 + P.Tier / 2, 1, 3); ++d)
			{
				const ECartelWealthTier DTier = (P.Tier >= 3) ? ECartelWealthTier::Wealthy : ECartelWealthTier::WorkingClass;
				P.Defenders.Add(GenerateCitizenProfile(DTier, P.OwnerFaction, FMath::Clamp(P.Tier + State.RivalWaveNumber / 2, 1, 15)));
			}
			RaidNote = FString::Printf(TEXT(" %s raided by %s! Retake it in Turf Wars!"), *P.Name, *P.OwnerFaction);
			break;
		}
	}
	ApplyPlotBannerVisuals();
	if (GetRivalPlotCount() < 2 || (State.Day % 3 == 0 && State.TakeoverPlots.Num() < 14))
	{
		SpawnRivalWavePlot(true);
	}

	SpawnDailyOrders();
	ApplyCashPalletVisibility();
	if (CachedWorld.IsValid()) UpdateSunLighting(CachedWorld.Get());
	SaveSlot(State.ActiveSaveSlot, true);

	FString Msg = FString::Printf(TEXT("Day %d! %s | +%d Drop raw."), State.Day, *State.MarketEventTitle, 2 + BonusDrop);
	if (AutoWashed > 0) Msg += FString::Printf(TEXT(" Washed %s."), *FormatMoney(AutoWashed));
	if (GrowHarvest > 0) Msg += FString::Printf(TEXT(" Harvest +%d."), GrowHarvest);
	if (CrewPacked + RosterPacked > 0) Msg += FString::Printf(TEXT(" Packed %d."), CrewPacked + RosterPacked);
	if (CrewSoldDirty + RosterSoldDirty > 0) Msg += FString::Printf(TEXT(" Crew sold %s."), *FormatMoney(CrewSoldDirty + RosterSoldDirty));
	if (TurfIncome > 0) Msg += FString::Printf(TEXT(" Plots/Turf +%s."), *FormatMoney(TurfIncome));
	Msg += BustNotice + RivalNote + RaidNote;
	LogActivity(Msg, BustNotice.IsEmpty() && RivalNote.IsEmpty() && RaidNote.IsEmpty() ? ECartelToastTone::Success : ECartelToastTone::Warning);
	PushToast(FString::Printf(TEXT("Day %d — 08:00 (%s)"), State.Day, *State.ActiveEventTitle), Msg, BustNotice.IsEmpty() ? ECartelToastTone::Success : ECartelToastTone::Warning, 7.0);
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
	if (bNext) { bDevOpen = false; bPhoneOpen = false; bSettingsOpen = false; bDealOpen = false; bVictoryOpen = false; bRecruitsOpen = false; bTurfWarsOpen = false; bPropertiesOpen = false; bRoutesOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::ToggleDevPanel()
{
	const bool bNext = !bDevOpen;
	bDevOpen = bNext;
	if (bNext) { bHelpOpen = false; bPhoneOpen = false; bSettingsOpen = false; bDealOpen = false; bVictoryOpen = false; bRecruitsOpen = false; bTurfWarsOpen = false; bPropertiesOpen = false; bRoutesOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::TogglePhone()
{
	const bool bNext = !bPhoneOpen;
	bPhoneOpen = bNext;
	if (bNext)
	{
		PhoneTabIndex = -1;
		bHelpOpen = false; bDevOpen = false; bSettingsOpen = false; bDealOpen = false; bVictoryOpen = false;
		bRecruitsOpen = false; bTurfWarsOpen = false; bPropertiesOpen = false; bRoutesOpen = false;
	}
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::ToggleSettings()
{
	const bool bNext = !bSettingsOpen;
	bSettingsOpen = bNext;
	if (bNext) { bHelpOpen = false; bDevOpen = false; bPhoneOpen = false; bDealOpen = false; bVictoryOpen = false; bRecruitsOpen = false; bTurfWarsOpen = false; bPropertiesOpen = false; bRoutesOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::ToggleRecruits()
{
	const bool bNext = !bRecruitsOpen;
	bRecruitsOpen = bNext;
	if (bNext) { bHelpOpen = false; bDevOpen = false; bPhoneOpen = false; bSettingsOpen = false; bDealOpen = false; bVictoryOpen = false; bTurfWarsOpen = false; bPropertiesOpen = false; bRoutesOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::ToggleTurfWars()
{
	const bool bNext = !bTurfWarsOpen;
	bTurfWarsOpen = bNext;
	if (bNext) { bHelpOpen = false; bDevOpen = false; bPhoneOpen = false; bSettingsOpen = false; bDealOpen = false; bVictoryOpen = false; bRecruitsOpen = false; bPropertiesOpen = false; bRoutesOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::ToggleProperties()
{
	const bool bNext = !bPropertiesOpen;
	bPropertiesOpen = bNext;
	if (bNext) { bHelpOpen = false; bDevOpen = false; bPhoneOpen = false; bSettingsOpen = false; bDealOpen = false; bVictoryOpen = false; bRecruitsOpen = false; bTurfWarsOpen = false; bRoutesOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::ToggleRoutes()
{
	const bool bNext = !bRoutesOpen;
	bRoutesOpen = bNext;
	if (bNext) { bHelpOpen = false; bDevOpen = false; bPhoneOpen = false; bSettingsOpen = false; bDealOpen = false; bVictoryOpen = false; bRecruitsOpen = false; bTurfWarsOpen = false; bPropertiesOpen = false; }
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::OpenVictoryScreen()
{
	bVictoryOpen = true;
	bHelpOpen = false; bDevOpen = false; bPhoneOpen = false; bSettingsOpen = false; bDealOpen = false;
	bRecruitsOpen = false; bTurfWarsOpen = false; bPropertiesOpen = false; bRoutesOpen = false;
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
	PhoneTabIndex = FMath::Clamp(TabIndex, -1, 3);
	BumpRevision();
}

void UCartelGameSubsystem::ToggleCursorMode()
{
	bCursorUnlocked = !bCursorUnlocked;
	SyncPlayerInputMode();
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
	bRecruitsOpen = false;
	bTurfWarsOpen = false;
	bPropertiesOpen = false;
	bRoutesOpen = false;
	bCursorUnlocked = false;
	PendingDealOrderIndex = -1;
	PendingDealNpc.Reset();
	SyncPlayerInputMode();
	BumpRevision();
}

void UCartelGameSubsystem::UpdateObjectiveBeacon()
{
	UWorld* World = CachedWorld.Get();
	if (!World || !World->IsGameWorld()) return;

	FVector TargetPos = FVector::ZeroVector;
	FString TargetLabel;
	if (!GetActiveObjectiveLocation(TargetPos, TargetLabel))
	{
		if (ObjectiveBeaconActor.IsValid())
		{
			ObjectiveBeaconActor->SetActorHiddenInGame(true);
		}
		return;
	}

	if (!ObjectiveBeaconActor.IsValid())
	{
		UStaticMesh* Cyl = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
		if (!Cyl) return;
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		AStaticMeshActor* Beacon = World->SpawnActor<AStaticMeshActor>(TargetPos + FVector(0.f, 0.f, 900.f), FRotator::ZeroRotator, Params);
		if (!Beacon) return;
		if (UStaticMeshComponent* Mesh = Beacon->GetStaticMeshComponent())
		{
			Mesh->SetMobility(EComponentMobility::Movable);
			Mesh->SetStaticMesh(Cyl);
			Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
			Mesh->SetCastShadow(false);
			Mesh->SetWorldScale3D(FVector(0.32f, 0.32f, 18.0f));
			if (UMaterialInterface* BaseMat = LoadObject<UMaterialInterface>(nullptr, TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial")))
			{
				if (UMaterialInstanceDynamic* MID = UMaterialInstanceDynamic::Create(BaseMat, Mesh))
				{
					MID->SetVectorParameterValue(TEXT("Color"), FLinearColor(1.0f, 0.80f, 0.16f, 0.85f));
					MID->SetScalarParameterValue(TEXT("Roughness"), 0.15f);
					MID->SetScalarParameterValue(TEXT("Metallic"), 0.2f);
					Mesh->SetMaterial(0, MID);
				}
			}
		}
		ObjectiveBeaconActor = Beacon;
	}

	if (AActor* Beacon = ObjectiveBeaconActor.Get())
	{
		const double Pulse = 0.85 + 0.22 * FMath::Sin(FPlatformTime::Seconds() * 3.6);
		Beacon->SetActorHiddenInGame(false);
		Beacon->SetActorLocation(TargetPos + FVector(0.f, 0.f, 920.f + static_cast<float>(FMath::Sin(FPlatformTime::Seconds() * 2.5)) * 45.f));
		Beacon->SetActorScale3D(FVector(static_cast<float>(0.28 * Pulse), static_cast<float>(0.28 * Pulse), 18.0f));
	}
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
	const FString CapLabel = Cap <= 0.f ? FString(TEXT("Unlimited")) : FString::Printf(TEXT("%.0f"), Cap);
	return FString::Printf(
		TEXT("Current: %dx%d  |  %s  |  Quality: %s  |  Scale: %.0f%%  |  VSync: %s  |  FPS Cap: %s"),
		Res.X,
		Res.Y,
		WLabel,
		QLabel,
		Scale,
		GUS->IsVSyncEnabled() ? TEXT("ON") : TEXT("OFF"),
		*CapLabel);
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

bool UCartelGameSubsystem::SaveSlot(int32 SlotIndex, bool bSilent)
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
	Obj->SetBoolField(TEXT("bCrewLookoutBusted"), State.bCrewLookoutBusted);
	Obj->SetBoolField(TEXT("bCrewPackerBusted"), State.bCrewPackerBusted);
	Obj->SetBoolField(TEXT("bCrewRunnerBusted"), State.bCrewRunnerBusted);
	Obj->SetNumberField(TEXT("crewMorale"), State.CrewMorale);
	Obj->SetBoolField(TEXT("bTurfAlleyOwned"), State.bTurfAlleyOwned);
	Obj->SetBoolField(TEXT("bTurfNorthOwned"), State.bTurfNorthOwned);
	Obj->SetNumberField(TEXT("redlineStanding"), State.RedlineStanding);
	Obj->SetNumberField(TEXT("jackalsStanding"), State.JackalsStanding);
	Obj->SetNumberField(TEXT("redlineTruceDays"), State.RedlineTruceDays);
	Obj->SetNumberField(TEXT("jackalsTruceDays"), State.JackalsTruceDays);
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
	Obj->SetBoolField(TEXT("bSmugglingRunDoneToday"), State.bSmugglingRunDoneToday);
	Obj->SetNumberField(TEXT("pedestriansRobbed"), State.PedestriansRobbed);
	Obj->SetStringField(TEXT("activeEventTitle"), State.ActiveEventTitle);
	Obj->SetNumberField(TEXT("demandSpikeStrain"), static_cast<int32>(State.DemandSpikeStrain));
	Obj->SetStringField(TEXT("demandSpikeNeighborhood"), State.DemandSpikeNeighborhood);
	Obj->SetStringField(TEXT("marketEventTitle"), State.MarketEventTitle);
	Obj->SetNumberField(TEXT("errandsCompletedToday"), State.ErrandsCompletedToday);
	Obj->SetNumberField(TEXT("totalErrandsCompleted"), State.TotalErrandsCompleted);
	Obj->SetNumberField(TEXT("bribesPaidCount"), State.BribesPaidCount);
	Obj->SetStringField(TEXT("currentZoneName"), State.CurrentZoneName);
	Obj->SetNumberField(TEXT("rivalWaveNumber"), State.RivalWaveNumber);
	Obj->SetNumberField(TEXT("plotsTakenOverCount"), State.PlotsTakenOverCount);
	Obj->SetNumberField(TEXT("recruitsCapturedCount"), State.RecruitsCapturedCount);
	Obj->SetNumberField(TEXT("nextCitizenSerial"), State.NextCitizenSerial);
	Obj->SetNumberField(TEXT("nextPlotSerial"), State.NextPlotSerial);
	Obj->SetNumberField(TEXT("heatMainCity"), State.HeatMainCity);
	Obj->SetNumberField(TEXT("heatWarehouses"), State.HeatWarehouses);
	Obj->SetNumberField(TEXT("heatMansion"), State.HeatMansion);
	Obj->SetNumberField(TEXT("heatAirport"), State.HeatAirport);
	Obj->SetNumberField(TEXT("bossesDefeated"), State.BossesDefeatedCount);
	Obj->SetNumberField(TEXT("loyaltyQuestsDone"), State.LoyaltyQuestsCompleted);
	Obj->SetNumberField(TEXT("betrayalEvents"), State.BetrayalEventsCount);

	auto SerializeCitizen = [](const FCartelCitizenProfile& C) -> TSharedRef<FJsonObject> {
		TSharedRef<FJsonObject> CJ = MakeShared<FJsonObject>();
		CJ->SetStringField(TEXT("id"), C.CitizenId);
		CJ->SetStringField(TEXT("name"), C.Name);
		CJ->SetStringField(TEXT("job"), C.JobTitle);
		CJ->SetNumberField(TEXT("wealth"), static_cast<int32>(C.WealthTier));
		CJ->SetNumberField(TEXT("level"), C.Level);
		CJ->SetNumberField(TEXT("maxHp"), C.MaxHp);
		CJ->SetNumberField(TEXT("hp"), C.Hp);
		CJ->SetNumberField(TEXT("muscle"), C.Muscle);
		CJ->SetNumberField(TEXT("stealth"), C.Stealth);
		CJ->SetNumberField(TEXT("charisma"), C.Charisma);
		CJ->SetNumberField(TEXT("protection"), C.Protection);
		CJ->SetNumberField(TEXT("weapons"), C.Weapons);
		CJ->SetNumberField(TEXT("weaponTier"), C.WeaponTier);
		CJ->SetNumberField(TEXT("loyalty"), C.Loyalty);
		CJ->SetNumberField(TEXT("logistics"), C.LogisticsSkill);
		CJ->SetNumberField(TEXT("finance"), C.FinanceSkill);
		CJ->SetNumberField(TEXT("street"), C.StreetSkill);
		CJ->SetNumberField(TEXT("minRob"), C.MinRobCash);
		CJ->SetNumberField(TEXT("maxRob"), C.MaxRobCash);
		CJ->SetNumberField(TEXT("hireFee"), C.HireFeeClean);
		CJ->SetNumberField(TEXT("minRep"), C.MinReputationReq);
		CJ->SetNumberField(TEXT("minCha"), C.MinCharismaReq);
		CJ->SetNumberField(TEXT("minHome"), C.MinHomeTierReq);
		CJ->SetBoolField(TEXT("hired"), C.bHired);
		CJ->SetBoolField(TEXT("busted"), C.bBusted);
		CJ->SetBoolField(TEXT("captured"), C.bCapturedFromRival);
		CJ->SetBoolField(TEXT("loyaltyQuest"), C.bLoyaltyQuestActive);
		CJ->SetStringField(TEXT("faction"), C.SourceFaction);
		CJ->SetStringField(TEXT("plotId"), C.AssignedPlotId);
		CJ->SetNumberField(TEXT("role"), static_cast<int32>(C.AssignedRole));
		return CJ;
	};
	TArray<TSharedPtr<FJsonValue>> RecArr;
	for (const FCartelCitizenProfile& R : State.RecruitedCrew) RecArr.Add(MakeShared<FJsonValueObject>(SerializeCitizen(R)));
	Obj->SetArrayField(TEXT("recruitedCrew"), RecArr);

	TArray<TSharedPtr<FJsonValue>> PlotArr;
	for (const FCartelTakeoverPlot& P : State.TakeoverPlots)
	{
		TSharedRef<FJsonObject> PJ = MakeShared<FJsonObject>();
		PJ->SetStringField(TEXT("id"), P.PlotId);
		PJ->SetStringField(TEXT("name"), P.Name);
		PJ->SetStringField(TEXT("district"), P.District);
		PJ->SetNumberField(TEXT("kind"), static_cast<int32>(P.Kind));
		PJ->SetStringField(TEXT("owner"), P.OwnerFaction);
		PJ->SetNumberField(TEXT("tier"), P.Tier);
		PJ->SetNumberField(TEXT("income"), P.DailyDirtyIncome);
		PJ->SetNumberField(TEXT("washBonus"), P.DailyWashCapBonus);
		PJ->SetNumberField(TEXT("capBonus"), P.RecruitCapBonus);
		PJ->SetNumberField(TEXT("bribe"), P.BribeCostDirty);
		PJ->SetNumberField(TEXT("power"), P.GarrisonPower);
		PJ->SetNumberField(TEXT("defLv"), P.DefenseLevel);
		PJ->SetNumberField(TEXT("secUpLv"), P.SecurityUpgradeLevel);
		PJ->SetNumberField(TEXT("cooldown"), P.RaidCooldownDays);
		PJ->SetBoolField(TEXT("wave"), P.bProceduralWave);
		PJ->SetBoolField(TEXT("isBoss"), P.bIsBossStronghold);
		PJ->SetStringField(TEXT("bossName"), P.BossLieutenantName);
		TArray<TSharedPtr<FJsonValue>> DefArr;
		for (const FCartelCitizenProfile& D : P.Defenders) DefArr.Add(MakeShared<FJsonValueObject>(SerializeCitizen(D)));
		PJ->SetArrayField(TEXT("defenders"), DefArr);
		PlotArr.Add(MakeShared<FJsonValueObject>(PJ));
	}
	Obj->SetArrayField(TEXT("takeoverPlots"), PlotArr);

	FString Output;
	TSharedRef<TJsonWriter<>> Writer = TJsonWriterFactory<>::Create(&Output);
	if (!FJsonSerializer::Serialize(Obj, Writer)) return false;

	const bool bOk = FFileHelper::SaveStringToFile(Output, *Path, FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
	if (bOk)
	{
		State.LastAutoSaveLabel = FString::Printf(TEXT("D%d %s"), State.Day, *FormatClock());
		LastSaveStatus = FString::Printf(TEXT("Saved Slot %d (Day %d, %s Dirty, %s Clean @ %s)"), SafeSlot, State.Day, *FormatMoney(State.CashDirty), *FormatMoney(State.CashClean), *State.CurrentZoneName);
		if (!bSilent) PushToast(TEXT("Game Saved"), LastSaveStatus, ECartelToastTone::Success, 3.0);
	}
	BumpRevision();
	return bOk;
}

bool UCartelGameSubsystem::LoadSlot(int32 SlotIndex, bool bRestorePosition)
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
	if (Obj->TryGetBoolField(TEXT("bCrewLookoutBusted"), bBool)) State.bCrewLookoutBusted = bBool;
	if (Obj->TryGetBoolField(TEXT("bCrewPackerBusted"), bBool)) State.bCrewPackerBusted = bBool;
	if (Obj->TryGetBoolField(TEXT("bCrewRunnerBusted"), bBool)) State.bCrewRunnerBusted = bBool;
	if (Obj->TryGetNumberField(TEXT("crewMorale"), Num)) State.CrewMorale = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 0, 100);
	if (Obj->TryGetNumberField(TEXT("redlineStanding"), Num)) State.RedlineStanding = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 0, 100);
	if (Obj->TryGetNumberField(TEXT("jackalsStanding"), Num)) State.JackalsStanding = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 0, 100);
	if (Obj->TryGetNumberField(TEXT("redlineTruceDays"), Num)) State.RedlineTruceDays = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("jackalsTruceDays"), Num)) State.JackalsTruceDays = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetBoolField(TEXT("bSmugglingRunDoneToday"), bBool)) State.bSmugglingRunDoneToday = bBool;
	if (Obj->TryGetNumberField(TEXT("pedestriansRobbed"), Num)) State.PedestriansRobbed = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	FString EvStr;
	if (Obj->TryGetStringField(TEXT("activeEventTitle"), EvStr)) State.ActiveEventTitle = EvStr;
	if (Obj->TryGetNumberField(TEXT("demandSpikeStrain"), Num)) State.DemandSpikeStrain = static_cast<ECartelStrain>(FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 0, 2));
	if (Obj->TryGetStringField(TEXT("demandSpikeNeighborhood"), EvStr)) State.DemandSpikeNeighborhood = EvStr;
	if (Obj->TryGetStringField(TEXT("marketEventTitle"), EvStr)) State.MarketEventTitle = EvStr;
	if (Obj->TryGetNumberField(TEXT("errandsCompletedToday"), Num)) State.ErrandsCompletedToday = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(Num)), 0, 3);
	if (Obj->TryGetNumberField(TEXT("totalErrandsCompleted"), Num)) State.TotalErrandsCompleted = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("bribesPaidCount"), Num)) State.BribesPaidCount = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetStringField(TEXT("currentZoneName"), EvStr)) State.CurrentZoneName = EvStr;
	if (Obj->TryGetNumberField(TEXT("rivalWaveNumber"), Num)) State.RivalWaveNumber = FMath::Max(1, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("plotsTakenOverCount"), Num)) State.PlotsTakenOverCount = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("recruitsCapturedCount"), Num)) State.RecruitsCapturedCount = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("nextCitizenSerial"), Num)) State.NextCitizenSerial = FMath::Max(1, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("nextPlotSerial"), Num)) State.NextPlotSerial = FMath::Max(1, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("heatMainCity"), Num)) State.HeatMainCity = FMath::Clamp(Num, 0.0, 100.0);
	if (Obj->TryGetNumberField(TEXT("heatWarehouses"), Num)) State.HeatWarehouses = FMath::Clamp(Num, 0.0, 100.0);
	if (Obj->TryGetNumberField(TEXT("heatMansion"), Num)) State.HeatMansion = FMath::Clamp(Num, 0.0, 100.0);
	if (Obj->TryGetNumberField(TEXT("heatAirport"), Num)) State.HeatAirport = FMath::Clamp(Num, 0.0, 100.0);
	if (Obj->TryGetNumberField(TEXT("bossesDefeated"), Num)) State.BossesDefeatedCount = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("loyaltyQuestsDone"), Num)) State.LoyaltyQuestsCompleted = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));
	if (Obj->TryGetNumberField(TEXT("betrayalEvents"), Num)) State.BetrayalEventsCount = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(Num)));

	auto ParseCitizen = [](const TSharedPtr<FJsonObject>& CJ) -> FCartelCitizenProfile {
		FCartelCitizenProfile C;
		double V = 0.0;
		bool B = false;
		FString S;
		if (CJ->TryGetStringField(TEXT("id"), S)) C.CitizenId = S;
		if (CJ->TryGetStringField(TEXT("name"), S)) C.Name = S;
		if (CJ->TryGetStringField(TEXT("job"), S)) C.JobTitle = S;
		if (CJ->TryGetNumberField(TEXT("wealth"), V)) C.WealthTier = static_cast<ECartelWealthTier>(FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 0, 6));
		if (CJ->TryGetNumberField(TEXT("level"), V)) C.Level = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 1, 15);
		if (CJ->TryGetNumberField(TEXT("maxHp"), V)) C.MaxHp = FMath::Max(40, static_cast<int32>(FMath::RoundToInt(V)));
		if (CJ->TryGetNumberField(TEXT("hp"), V)) C.Hp = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 0, C.MaxHp);
		if (CJ->TryGetNumberField(TEXT("muscle"), V)) C.Muscle = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 1, 100);
		if (CJ->TryGetNumberField(TEXT("stealth"), V)) C.Stealth = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 1, 100);
		if (CJ->TryGetNumberField(TEXT("charisma"), V)) C.Charisma = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 1, 100);
		if (CJ->TryGetNumberField(TEXT("protection"), V)) C.Protection = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 1, 100);
		if (CJ->TryGetNumberField(TEXT("weapons"), V)) C.Weapons = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 1, 100);
		if (CJ->TryGetNumberField(TEXT("weaponTier"), V)) C.WeaponTier = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 0, 5);
		if (CJ->TryGetNumberField(TEXT("loyalty"), V)) C.Loyalty = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 0, 100);
		if (CJ->TryGetNumberField(TEXT("logistics"), V)) C.LogisticsSkill = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 1, 100);
		if (CJ->TryGetNumberField(TEXT("finance"), V)) C.FinanceSkill = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 1, 100);
		if (CJ->TryGetNumberField(TEXT("street"), V)) C.StreetSkill = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 1, 100);
		if (CJ->TryGetNumberField(TEXT("minRob"), V)) C.MinRobCash = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(V)));
		if (CJ->TryGetNumberField(TEXT("maxRob"), V)) C.MaxRobCash = FMath::Max(C.MinRobCash, static_cast<int32>(FMath::RoundToInt(V)));
		if (CJ->TryGetNumberField(TEXT("hireFee"), V)) C.HireFeeClean = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(V)));
		if (CJ->TryGetNumberField(TEXT("minRep"), V)) C.MinReputationReq = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(V)));
		if (CJ->TryGetNumberField(TEXT("minCha"), V)) C.MinCharismaReq = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(V)));
		if (CJ->TryGetNumberField(TEXT("minHome"), V)) C.MinHomeTierReq = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 0, 4);
		if (CJ->TryGetBoolField(TEXT("hired"), B)) C.bHired = B;
		if (CJ->TryGetBoolField(TEXT("busted"), B)) C.bBusted = B;
		if (CJ->TryGetBoolField(TEXT("captured"), B)) C.bCapturedFromRival = B;
		if (CJ->TryGetBoolField(TEXT("loyaltyQuest"), B)) C.bLoyaltyQuestActive = B;
		if (CJ->TryGetStringField(TEXT("faction"), S)) C.SourceFaction = S;
		if (CJ->TryGetStringField(TEXT("plotId"), S)) C.AssignedPlotId = S;
		if (CJ->TryGetNumberField(TEXT("role"), V)) C.AssignedRole = static_cast<ECartelRecruitRole>(FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 0, 7));
		return C;
	};
	const TArray<TSharedPtr<FJsonValue>>* RecArrPtr = nullptr;
	if (Obj->TryGetArrayField(TEXT("recruitedCrew"), RecArrPtr) && RecArrPtr)
	{
		State.RecruitedCrew.Empty();
		for (const TSharedPtr<FJsonValue>& Val : *RecArrPtr)
		{
			if (const TSharedPtr<FJsonObject>* CJ = nullptr; Val->TryGetObject(CJ) && CJ && CJ->IsValid())
			{
				State.RecruitedCrew.Add(ParseCitizen(*CJ));
			}
		}
	}
	const TArray<TSharedPtr<FJsonValue>>* PlotArrPtr = nullptr;
	if (Obj->TryGetArrayField(TEXT("takeoverPlots"), PlotArrPtr) && PlotArrPtr)
	{
		State.TakeoverPlots.Empty();
		for (const TSharedPtr<FJsonValue>& Val : *PlotArrPtr)
		{
			if (const TSharedPtr<FJsonObject>* PJ = nullptr; Val->TryGetObject(PJ) && PJ && PJ->IsValid())
			{
				FCartelTakeoverPlot P;
				double V = 0.0; bool B = false; FString S;
				if ((*PJ)->TryGetStringField(TEXT("id"), S)) P.PlotId = S;
				if ((*PJ)->TryGetStringField(TEXT("name"), S)) P.Name = S;
				if ((*PJ)->TryGetStringField(TEXT("district"), S)) P.District = S;
				if ((*PJ)->TryGetNumberField(TEXT("kind"), V)) P.Kind = static_cast<ECartelPlotKind>(FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 0, 4));
				if ((*PJ)->TryGetStringField(TEXT("owner"), S)) P.OwnerFaction = S;
				if ((*PJ)->TryGetNumberField(TEXT("tier"), V)) P.Tier = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 1, 5);
				if ((*PJ)->TryGetNumberField(TEXT("income"), V)) P.DailyDirtyIncome = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(V)));
				if ((*PJ)->TryGetNumberField(TEXT("washBonus"), V)) P.DailyWashCapBonus = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(V)));
				if ((*PJ)->TryGetNumberField(TEXT("capBonus"), V)) P.RecruitCapBonus = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(V)));
				if ((*PJ)->TryGetNumberField(TEXT("bribe"), V)) P.BribeCostDirty = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(V)));
				if ((*PJ)->TryGetNumberField(TEXT("power"), V)) P.GarrisonPower = FMath::Max(5, static_cast<int32>(FMath::RoundToInt(V)));
				if ((*PJ)->TryGetNumberField(TEXT("defLv"), V)) P.DefenseLevel = FMath::Max(1, static_cast<int32>(FMath::RoundToInt(V)));
				if ((*PJ)->TryGetNumberField(TEXT("secUpLv"), V)) P.SecurityUpgradeLevel = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(V)), 0, 3);
				if ((*PJ)->TryGetNumberField(TEXT("cooldown"), V)) P.RaidCooldownDays = FMath::Max(0, static_cast<int32>(FMath::RoundToInt(V)));
				if ((*PJ)->TryGetBoolField(TEXT("wave"), B)) P.bProceduralWave = B;
				if ((*PJ)->TryGetBoolField(TEXT("isBoss"), B)) P.bIsBossStronghold = B;
				if ((*PJ)->TryGetStringField(TEXT("bossName"), S)) P.BossLieutenantName = S;
				const TArray<TSharedPtr<FJsonValue>>* DefArrPtr = nullptr;
				if ((*PJ)->TryGetArrayField(TEXT("defenders"), DefArrPtr) && DefArrPtr)
				{
					for (const TSharedPtr<FJsonValue>& DV : *DefArrPtr)
					{
						if (const TSharedPtr<FJsonObject>* DJ = nullptr; DV->TryGetObject(DJ) && DJ && DJ->IsValid())
						{
							P.Defenders.Add(ParseCitizen(*DJ));
						}
					}
				}
				State.TakeoverPlots.Add(P);
			}
		}
	}
	EnsureCitizensAndPlotsInitialized();

	State.ActiveSaveSlot = SafeSlot;
	State.Suspicion = 0.0;
	SpawnDailyOrders();
	ApplyCashPalletVisibility();
	ApplyCrewVisibility();
	ApplyTurfVisuals();
	ApplyUpgradeEffectsToPlayer();
	if (CachedWorld.IsValid())
	{
		UpdateSunLighting(CachedWorld.Get());
		if (bRestorePosition)
		{
			if (ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(CachedWorld.Get(), 0)))
			{
				Player->SetActorLocation(GetZoneLocation(State.CurrentZoneName));
			}
		}
	}

	LastSaveStatus = FString::Printf(TEXT("Loaded Slot %d (Day %d, %s Dirty, %s Clean @ %s)"), SafeSlot, State.Day, *FormatMoney(State.CashDirty), *FormatMoney(State.CashClean), *State.CurrentZoneName);
	if (CachedWorld.IsValid()) PushToast(TEXT("Save Loaded!"), LastSaveStatus, ECartelToastTone::Success, 4.0);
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
	RollDailyMarketAndEvent();
	SpawnDailyOrders();
	EnsureCitizensAndPlotsInitialized();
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

int32 UCartelGameSubsystem::GetWantedStars() const
{
	if (State.Heat >= 90.0) return 5;
	if (State.Heat >= 70.0) return 4;
	if (State.Heat >= 50.0) return 3;
	if (State.Heat >= 30.0) return 2;
	if (State.Heat >= 12.0) return 1;
	return 0;
}

FString UCartelGameSubsystem::GetWantedStarsString() const
{
	const int32 Stars = GetWantedStars();
	FString Out;
	for (int32 i = 0; i < 5; ++i)
	{
		Out += (i < Stars) ? TEXT("★") : TEXT("☆");
	}
	return FString::Printf(TEXT("%s (%d★)"), *Out, Stars);
}

int32 UCartelGameSubsystem::GetHeatBribeCost() const
{
	const int32 Stars = GetWantedStars();
	return FMath::Max(250, Stars * 350);
}

int32 UCartelGameSubsystem::GetCrewBailCost() const
{
	return State.bOwnsMansion ? 400 : 600;
}

int32 UCartelGameSubsystem::GetTurfBribeCost(const FString& TurfKey) const
{
	const bool bAlley = (TurfKey == TEXT("Alley"));
	const int32 Base = bAlley ? 2000 : 3500;
	const int32 Standing = bAlley ? State.RedlineStanding : State.JackalsStanding;
	return (Standing >= 70) ? static_cast<int32>(FMath::RoundToInt(Base * 0.75)) : Base;
}

double UCartelGameSubsystem::GetMarketMultiplierForSale(const FString& SpotHint, ECartelStrain Strain) const
{
	const bool bStrainMatches = (Strain == State.DemandSpikeStrain);
	const bool bSpotMatches = (State.DemandSpikeNeighborhood == TEXT("All Streets")) || SpotHint.Contains(State.DemandSpikeNeighborhood) || (SpotHint == TEXT("Street Corner"));
	return (bStrainMatches && bSpotMatches) ? State.DemandSpikeMultiplier : 1.0;
}

bool UCartelGameSubsystem::HasAnyBustedCrew() const
{
	return State.bCrewLookoutBusted || State.bCrewPackerBusted || State.bCrewRunnerBusted;
}

FString UCartelGameSubsystem::GetOpsAndTravelSummary() const
{
	FString BustedLabel = TEXT("None");
	if (State.bCrewLookoutBusted) BustedLabel = TEXT("Kieran (Lookout)");
	else if (State.bCrewPackerBusted) BustedLabel = TEXT("Dante (Packer)");
	else if (State.bCrewRunnerBusted) BustedLabel = TEXT("Sasha (Runner)");

	return FString::Printf(
		TEXT("Wanted: %s  |  Morale: %d%%  |  Busted: %s\nErrands Today: %d/3  |  Event: %s\nZone: %s  |  Auto-Save: %s  |  Airfield: %s  |  Plane: %s"),
		*GetWantedStarsString(),
		State.CrewMorale,
		*BustedLabel,
		State.ErrandsCompletedToday,
		*State.ActiveEventTitle,
		*State.CurrentZoneName,
		*State.LastAutoSaveLabel,
		State.bOwnsAirport ? TEXT("OWNED") : TEXT("$45k"),
		State.bOwnsPlane ? (State.bSmugglingRunDoneToday ? TEXT("FLOWN") : TEXT("READY")) : TEXT("$25k"));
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
	const double MarketMult = GetMarketMultiplierForSale(O.SpotHint, State.ActiveStrain);
	const int32 FairPay = static_cast<int32>(FMath::RoundToInt(static_cast<double>(O.PayoutDirty) * StrainMult * PrefMult * LoyaltyMult * PurityMult * MarketMult));
	const int32 MidChance = FMath::Clamp(58 + Loyalty * 6 + (bMatch ? 18 : 0) + (State.MixPurity >= 85.0 ? 12 : 0), 30, 96);
	const int32 HighChance = FMath::Clamp(32 + Loyalty * 6 + (bMatch ? 20 : 0) + (State.MixPurity >= 85.0 ? 10 : 0), 15, 86);
	return FString::Printf(
		TEXT("Buyer: %s  (Loyalty Lv%d)   |   Order: %d Bag(s)\nPreferred Strain: %s   |   Your Batch: %s (%d%%)%s%s\nFair Offer: %s (100%%)   |   +15%% Chance: %d%%   |   +30%% Chance: %d%%"),
		*O.BuyerName,
		Loyalty,
		O.BagsWanted,
		*GetStrainLabel(O.PreferredStrain),
		*GetStrainLabel(State.ActiveStrain),
		static_cast<int32>(FMath::RoundToInt(State.MixPurity)),
		bMatch ? TEXT("  [MATCH +15%]") : TEXT(""),
		MarketMult > 1.01 ? TEXT("  [SPIKE +35%!]") : TEXT(""),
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
		TEXT("Days Elapsed: %d   |   Rank: %s\nTotal Deals Completed: %d   |   Best Purity Sold: %d%%\nTotal Dirty Earned: %s   |   Total Cash Washed: %s\nProperties Owned: %d / 5   |   Rival Turf Held: %d / 2   |   Crew Hired: %d / 3\nPlots Taken: %d   |   Bosses Defeated: %d   |   Loyalty Quests: %d\nTimes Busted: %d   |   Betrayals: %d"),
		State.Day,
		*GetRankTitle(),
		State.CompletedDeals,
		State.BestPuritySold,
		*FormatMoney(State.TotalDirtyEarned),
		*FormatMoney(State.TotalCashWashed),
		HubsOwned,
		TurfOwned,
		CrewHired,
		State.PlotsTakenOverCount,
		State.BossesDefeatedCount,
		State.LoyaltyQuestsCompleted,
		State.TimesBusted,
		State.BetrayalEventsCount);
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

bool UCartelGameSubsystem::GetActiveObjectiveLocation(FVector& OutLocation, FString& OutLabel) const
{
	OutLocation = FVector::ZeroVector;
	OutLabel = TEXT("Explore the block");
	if (!CachedWorld.IsValid()) return false;

	ECartelStationKind WantStation = ECartelStationKind::ApartmentBed;
	ECartelNpcRole WantNpcRole = ECartelNpcRole::Pedestrian;
	int32 WantBuyerIdx = -1;
	bool bWantNpc = false;

	if (State.RawUnits == 0 && State.BaggedUnits == 0 && State.DeadDropReadyUnits == 0 && State.CashClean < 60 && State.CashDirty < 60)
	{
		OutLabel = TEXT("Rob a Pedestrian [E] for $60+");
		WantNpcRole = ECartelNpcRole::Pedestrian;
		bWantNpc = true;
	}
	else if (State.RawUnits == 0 && State.BaggedUnits == 0 && State.DeadDropReadyUnits == 0 && (State.CashClean >= 60 || State.CashDirty >= 60))
	{
		OutLabel = TEXT("Buy Raw from Trey (Dealer) [E]");
		WantNpcRole = ECartelNpcRole::Dealer;
		bWantNpc = true;
	}
	else if (State.DeadDropReadyUnits > 0 && State.RawUnits == 0)
	{
		OutLabel = TEXT("Alley Dead Drop");
		WantStation = ECartelStationKind::DeadDrop;
	}
	else if (State.BaggedUnits < 2 && State.RawUnits > 0)
	{
		OutLabel = TEXT("Packing Table");
		WantStation = ECartelStationKind::PackingTable;
	}
	else if (State.BaggedUnits >= 1)
	{
		for (int32 i = 0; i < State.Orders.Num(); ++i)
		{
			if (!State.Orders[i].bCompleted)
			{
				OutLabel = State.Orders[i].BuyerName;
				WantBuyerIdx = i;
				WantNpcRole = ECartelNpcRole::Buyer;
				bWantNpc = true;
				break;
			}
		}
	}

	if (!bWantNpc && WantStation == ECartelStationKind::ApartmentBed)
	{
		if (!State.bOwnsLaundromat && State.CashClean < 5000)
		{
			OutLabel = TEXT("Street Exchange");
			WantStation = ECartelStationKind::StreetExchange;
		}
		else if (!State.bOwnsLaundromat && State.CashClean >= 5000)
		{
			OutLabel = TEXT("Laundromat Sign");
			WantStation = ECartelStationKind::LaundromatBuySign;
		}
		else if (!State.bOwnsGrowHouse && State.CashClean >= 12000)
		{
			OutLabel = TEXT("Grow House Sign");
			WantStation = ECartelStationKind::GrowHouseSign;
		}
		else if (!State.bOwnsWarehouse && State.CashClean >= 28000)
		{
			OutLabel = TEXT("Warehouse Sign");
			WantStation = ECartelStationKind::WarehouseSign;
		}
		else if (!State.bOwnsMansion && State.CashClean >= 65000)
		{
			OutLabel = TEXT("Mansion Sign");
			WantStation = ECartelStationKind::MansionSign;
		}
		else
		{
			OutLabel = TEXT("Apartment Bed");
		}
	}

	if (bWantNpc)
	{
		ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(CachedWorld.Get(), 0));
		const FVector PlayerPos = Player ? Player->GetActorLocation() : FVector::ZeroVector;
		TArray<AActor*> Npcs;
		UGameplayStatics::GetAllActorsOfClass(CachedWorld.Get(), ACartelNPC::StaticClass(), Npcs);
		float BestDistSq = TNumericLimits<float>::Max();
		bool bFound = false;
		for (AActor* A : Npcs)
		{
			if (ACartelNPC* Npc = Cast<ACartelNPC>(A))
			{
				if (Npc->GetRole() != WantNpcRole) continue;
				if (WantBuyerIdx >= 0 && Npc->GetOrderIndex() != WantBuyerIdx) continue;
				const float DistSq = FVector::DistSquared2D(PlayerPos, Npc->GetActorLocation());
				if (DistSq < BestDistSq)
				{
					BestDistSq = DistSq;
					OutLocation = Npc->GetActorLocation();
					bFound = true;
				}
			}
		}
		return bFound;
	}

	TArray<AActor*> Stations;
	UGameplayStatics::GetAllActorsOfClass(CachedWorld.Get(), ACartelStation::StaticClass(), Stations);
	for (AActor* A : Stations)
	{
		if (ACartelStation* St = Cast<ACartelStation>(A))
		{
			if (St->GetStationKind() == WantStation)
			{
				OutLocation = St->GetActorLocation();
				return true;
			}
		}
	}
	return false;
}

FString UCartelGameSubsystem::GetObjectiveCompassText() const
{
	if (!CachedWorld.IsValid()) return TEXT("");
	ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(CachedWorld.Get(), 0));
	if (!Player) return TEXT("");
	FVector TargetPos = FVector::ZeroVector;
	FString Label;
	if (!GetActiveObjectiveLocation(TargetPos, Label)) return TEXT("");

	FVector ToTarget = TargetPos - Player->GetActorLocation();
	const int32 Meters = static_cast<int32>(FMath::RoundToInt(static_cast<double>(ToTarget.Size2D()) / 100.0));
	ToTarget.Z = 0.f;
	if (!ToTarget.Normalize()) return FString::Printf(TEXT("WAYPOINT: %s (HERE)"), *Label);

	FVector Forward = Player->GetActorForwardVector();
	Forward.Z = 0.f;
	if (!Forward.Normalize()) Forward = FVector(1.f, 0.f, 0.f);
	const FVector Right(-Forward.Y, Forward.X, 0.f);
	const float FwdDot = FVector::DotProduct(Forward, ToTarget);
	const float RightDot = FVector::DotProduct(Right, ToTarget);

	const TCHAR* Arrow = TEXT("AHEAD");
	if (FwdDot < -0.5f) Arrow = TEXT("BEHIND");
	else if (RightDot > 0.45f && FwdDot > 0.2f) Arrow = TEXT("RIGHT-AHEAD");
	else if (RightDot < -0.45f && FwdDot > 0.2f) Arrow = TEXT("LEFT-AHEAD");
	else if (RightDot > 0.45f) Arrow = TEXT("RIGHT");
	else if (RightDot < -0.45f) Arrow = TEXT("LEFT");

	return FString::Printf(TEXT(">> %s (%dm %s)"), *Label, FMath::Max(0, Meters), Arrow);
}

FString UCartelGameSubsystem::GetActiveObjectiveText() const
{
	if (!CachedWorld.IsValid()) return TEXT("OBJ: Explore the block");
	ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(CachedWorld.Get(), 0));
	if (!Player) return TEXT("OBJ: Ready");

	FVector TargetPos = FVector::ZeroVector;
	FString TargetName;
	if (!GetActiveObjectiveLocation(TargetPos, TargetName))
	{
		return FString::Printf(TEXT("OBJ: %s"), *TargetName);
	}
	const int32 Meters = static_cast<int32>(FMath::RoundToInt(static_cast<double>(FVector::Dist2D(Player->GetActorLocation(), TargetPos)) / 100.0));
	return FString::Printf(TEXT("OBJ: %s — %dm"), *TargetName, FMath::Max(0, Meters));
}

FString UCartelGameSubsystem::GetNextStepHint() const
{
	if (State.RawUnits == 0 && State.BaggedUnits == 0 && State.DeadDropReadyUnits == 0 && State.CashClean < 60 && State.CashDirty < 60)
	{
		return TEXT("NEXT: Rob a pedestrian [E] OR run a clean Street Errand (Errands Board / Phone [Tab] -> Jobs & Travel) for $60+!");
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

// ============================================================================
// Rich Citizens, Wealth Tiers, Recruits & Endless Gang Takeover Plots (v1.6.443)
// ============================================================================

FString UCartelGameSubsystem::GetWealthTierLabel(ECartelWealthTier Tier)
{
	switch (Tier)
	{
	case ECartelWealthTier::Destitute: return TEXT("Destitute");
	case ECartelWealthTier::Poor: return TEXT("Poor");
	case ECartelWealthTier::WorkingClass: return TEXT("Working");
	case ECartelWealthTier::MiddleClass: return TEXT("Middle");
	case ECartelWealthTier::Wealthy: return TEXT("Wealthy");
	case ECartelWealthTier::Elite: return TEXT("Elite");
	case ECartelWealthTier::Tycoon: return TEXT("Tycoon");
	default: return TEXT("Local");
	}
}

FString UCartelGameSubsystem::GetRecruitRoleLabel(ECartelRecruitRole Role)
{
	switch (Role)
	{
	case ECartelRecruitRole::Lookout: return TEXT("Lookout");
	case ECartelRecruitRole::StreetRunner: return TEXT("Runner");
	case ECartelRecruitRole::WarehousePacker: return TEXT("Packer");
	case ECartelRecruitRole::Bodyguard: return TEXT("Bodyguard");
	case ECartelRecruitRole::PlotGuard: return TEXT("Plot Guard");
	case ECartelRecruitRole::BusinessExec: return TEXT("Biz Exec");
	case ECartelRecruitRole::SyndicateBroker: return TEXT("Broker");
	default: return TEXT("Idle");
	}
}

FString UCartelGameSubsystem::GetPlotKindLabel(ECartelPlotKind Kind)
{
	switch (Kind)
	{
	case ECartelPlotKind::Shopfront: return TEXT("Shopfront");
	case ECartelPlotKind::Warehouse: return TEXT("Warehouse");
	case ECartelPlotKind::Nightclub: return TEXT("Nightclub");
	case ECartelPlotKind::Hideout: return TEXT("Hideout");
	case ECartelPlotKind::TechFront: return TEXT("Tech Front");
	default: return TEXT("Plot");
	}
}

FCartelCitizenProfile UCartelGameSubsystem::GenerateCitizenProfile(ECartelWealthTier Tier, const FString& SourceFaction, int32 MinLevel)
{
	static const TArray<FString> FirstNames = {
		TEXT("Mendoza"), TEXT("Lil Ray"), TEXT("Slick"), TEXT("Carmen"), TEXT("Darius"), TEXT("Nina"),
		TEXT("Viktor"), TEXT("Jada"), TEXT("Mateo"), TEXT("Kira"), TEXT("Tariq"), TEXT("Rosa"),
		TEXT("Dexter"), TEXT("Sofia"), TEXT("Hector"), TEXT("Aaliyah"), TEXT("Gideon"), TEXT("Zara")
	};

	FCartelCitizenProfile C;
	C.CitizenId = FString::Printf(TEXT("CIT_%d"), State.NextCitizenSerial++);
	C.Name = FirstNames[FMath::RandRange(0, FirstNames.Num() - 1)];
	C.WealthTier = Tier;
	C.SourceFaction = SourceFaction;

	int32 BaseLvl = 1;
	int32 StatBase = 10;
	switch (Tier)
	{
	case ECartelWealthTier::Destitute:
		C.JobTitle = TEXT("Drifter"); BaseLvl = 1; StatBase = 8;
		C.MinRobCash = 0; C.MaxRobCash = 15;
		C.HireFeeClean = 120; C.MinReputationReq = 0; C.MinCharismaReq = 10; C.MinHomeTierReq = 0;
		break;
	case ECartelWealthTier::Poor:
		C.JobTitle = TEXT("Street Hustler"); BaseLvl = 1; StatBase = 14;
		C.MinRobCash = 0; C.MaxRobCash = 40;
		C.HireFeeClean = 240; C.MinReputationReq = 0; C.MinCharismaReq = 10; C.MinHomeTierReq = 0;
		break;
	case ECartelWealthTier::WorkingClass:
		C.JobTitle = TEXT("Dock Worker"); BaseLvl = 2; StatBase = 22;
		C.MinRobCash = 15; C.MaxRobCash = 135;
		C.HireFeeClean = 520; C.MinReputationReq = 2; C.MinCharismaReq = 12; C.MinHomeTierReq = 0;
		break;
	case ECartelWealthTier::MiddleClass:
		C.JobTitle = TEXT("Accountant"); BaseLvl = 4; StatBase = 34;
		C.MinRobCash = 60; C.MaxRobCash = 380;
		C.HireFeeClean = 1400; C.MinReputationReq = 6; C.MinCharismaReq = 16; C.MinHomeTierReq = 1;
		break;
	case ECartelWealthTier::Wealthy:
		C.JobTitle = TEXT("Club Owner"); BaseLvl = 7; StatBase = 48;
		C.MinRobCash = 260; C.MaxRobCash = 1250;
		C.HireFeeClean = 4200; C.MinReputationReq = 14; C.MinCharismaReq = 22; C.MinHomeTierReq = 2;
		break;
	case ECartelWealthTier::Elite:
		C.JobTitle = TEXT("Cartel Broker"); BaseLvl = 10; StatBase = 64;
		C.MinRobCash = 850; C.MaxRobCash = 3800;
		C.HireFeeClean = 11500; C.MinReputationReq = 24; C.MinCharismaReq = 32; C.MinHomeTierReq = 3;
		break;
	case ECartelWealthTier::Tycoon:
		C.JobTitle = TEXT("Financier Boss"); BaseLvl = 13; StatBase = 78;
		C.MinRobCash = 2500; C.MaxRobCash = 9500;
		C.HireFeeClean = 26000; C.MinReputationReq = 36; C.MinCharismaReq = 42; C.MinHomeTierReq = 4;
		break;
	}

	C.Level = FMath::Clamp(FMath::Max(MinLevel, BaseLvl + FMath::RandRange(0, 2)), 1, 15);
	C.MaxHp = 80 + C.Level * 12 + FMath::RandRange(0, 25);
	C.Hp = C.MaxHp;
	C.Muscle = FMath::Clamp(StatBase + FMath::RandRange(-4, 14), 5, 100);
	C.Stealth = FMath::Clamp(StatBase + FMath::RandRange(-4, 14), 5, 100);
	C.Charisma = FMath::Clamp(StatBase + FMath::RandRange(-2, 16), 5, 100);
	C.Protection = FMath::Clamp(StatBase + FMath::RandRange(-3, 18), 5, 100);
	C.Weapons = FMath::Clamp(StatBase + FMath::RandRange(-5, 16), 5, 100);
	C.WeaponTier = FMath::Clamp((C.Level - 1) / 3, 0, 5);
	C.Loyalty = SourceFaction.Equals(TEXT("Civilian")) ? FMath::RandRange(65, 88) : FMath::RandRange(45, 62);
	C.LogisticsSkill = FMath::Clamp(StatBase + FMath::RandRange(-6, 18), 5, 100);
	C.FinanceSkill = FMath::Clamp((Tier >= ECartelWealthTier::MiddleClass ? StatBase + 12 : StatBase - 4) + FMath::RandRange(-4, 16), 5, 100);
	C.StreetSkill = FMath::Clamp(StatBase + FMath::RandRange(-4, 16), 5, 100);
	return C;
}

void UCartelGameSubsystem::EnsureCitizensAndPlotsInitialized()
{
	if (State.AvailableCitizens.Num() == 0)
	{
		RefreshAvailableCitizens();
	}
	if (State.TakeoverPlots.Num() == 0)
	{
		auto MakePlot = [&](const FString& Name, const FString& Dist, ECartelPlotKind Kind, const FString& Owner, int32 Tier, int32 Income, int32 WashBonus, int32 CapBonus, int32 Bribe, int32 Garrison) {
			FCartelTakeoverPlot P;
			P.PlotId = FString::Printf(TEXT("PLOT_%d"), State.NextPlotSerial++);
			P.Name = Name;
			P.District = Dist;
			P.Kind = Kind;
			P.OwnerFaction = Owner;
			P.Tier = Tier;
			P.DailyDirtyIncome = Income;
			P.DailyWashCapBonus = WashBonus;
			P.RecruitCapBonus = CapBonus;
			P.BribeCostDirty = Bribe;
			P.GarrisonPower = Garrison;
			P.DefenseLevel = Tier;
			const int32 DefCount = FMath::Clamp(1 + Tier / 2, 1, 3);
			for (int32 i = 0; i < DefCount; ++i)
			{
				const ECartelWealthTier DT = (Tier >= 4) ? ECartelWealthTier::Elite : (Tier >= 3 ? ECartelWealthTier::Wealthy : (Tier == 2 ? ECartelWealthTier::MiddleClass : ECartelWealthTier::WorkingClass));
				P.Defenders.Add(GenerateCitizenProfile(DT, Owner, FMath::Clamp(Tier * 2, 1, 15)));
			}
			State.TakeoverPlots.Add(P);
		};
		MakePlot(TEXT("Alley Kiosk"), TEXT("MainCity"), ECartelPlotKind::Shopfront, TEXT("Redline"), 1, 280, 400, 2, 1600, 22);
		MakePlot(TEXT("Southside Garage"), TEXT("MainCity"), ECartelPlotKind::Hideout, TEXT("Jackals"), 1, 320, 0, 3, 2100, 28);
		MakePlot(TEXT("Dock Depot"), TEXT("Warehouses"), ECartelPlotKind::Warehouse, TEXT("Redline"), 2, 480, 600, 6, 4200, 46);
		MakePlot(TEXT("Harbor Car Wash"), TEXT("MainCity"), ECartelPlotKind::Shopfront, TEXT("Jackals"), 2, 560, 1400, 3, 5200, 52);
		MakePlot(TEXT("Velvet Nightclub"), TEXT("Mansion"), ECartelPlotKind::Nightclub, TEXT("Iron Syndicate"), 3, 980, 3200, 5, 11500, 78);
		MakePlot(TEXT("Neon Tech Front"), TEXT("Airport"), ECartelPlotKind::TechFront, TEXT("Crown Cartel"), 4, 1650, 6500, 8, 22000, 115);
	}
}

void UCartelGameSubsystem::RefreshAvailableCitizens()
{
	State.AvailableCitizens.Empty();
	const TArray<TPair<FString, ECartelWealthTier>> StreetCast = {
		{ TEXT("Marcus"), ECartelWealthTier::Destitute },
		{ TEXT("Elena"), ECartelWealthTier::Poor },
		{ TEXT("Samir"), ECartelWealthTier::WorkingClass },
		{ TEXT("Tina"), ECartelWealthTier::MiddleClass },
		{ TEXT("Owen"), ECartelWealthTier::Wealthy },
		{ TEXT("Priya"), ECartelWealthTier::Elite }
	};
	for (const auto& Entry : StreetCast)
	{
		FCartelCitizenProfile C = GenerateCitizenProfile(Entry.Value, TEXT("Civilian"), 1);
		C.Name = Entry.Key;
		State.AvailableCitizens.Add(C);
	}
	// Extra high-value prospects rotate through the Recruit Market every day!
	State.AvailableCitizens.Add(GenerateCitizenProfile(ECartelWealthTier::WorkingClass, TEXT("Civilian"), 2));
	State.AvailableCitizens.Add(GenerateCitizenProfile(ECartelWealthTier::MiddleClass, TEXT("Civilian"), 4));
	State.AvailableCitizens.Add(GenerateCitizenProfile(ECartelWealthTier::Wealthy, TEXT("Civilian"), 6));
	State.AvailableCitizens.Add(GenerateCitizenProfile(ECartelWealthTier::Tycoon, TEXT("Civilian"), 11));
}

void UCartelGameSubsystem::SpawnRivalWavePlot(bool bSilent)
{
	static const TArray<FString> Factions = { TEXT("Redline"), TEXT("Jackals"), TEXT("Iron Syndicate"), TEXT("Ghost Crew"), TEXT("Crown Cartel") };
	static const TArray<FString> Districts = { TEXT("MainCity"), TEXT("Warehouses"), TEXT("Mansion"), TEXT("Airport") };
	static const TArray<FString> Names = { TEXT("Brick Exchange"), TEXT("Pier Storage"), TEXT("Gold Lounge"), TEXT("Freight Annex"), TEXT("Skyline Office"), TEXT("West Pawn") };

	static const TArray<FString> BossLieutenants = { TEXT("Vex \"The Razor\""), TEXT("Margo Vance"), TEXT("Don Mateo"), TEXT("Viktor Krol"), TEXT("Sable Reyes") };
	State.RivalWaveNumber += 1;
	const bool bBossWave = (State.RivalWaveNumber % 3 == 0);
	const int32 WaveTier = FMath::Clamp(1 + State.RivalWaveNumber / 2 + (bBossWave ? 1 : 0), 1, 5);
	const FString Faction = Factions[FMath::RandRange(0, Factions.Num() - 1)];
	FCartelTakeoverPlot P;
	P.PlotId = FString::Printf(TEXT("PLOT_%d"), State.NextPlotSerial++);
	P.bIsBossStronghold = bBossWave;
	P.BossLieutenantName = bBossWave ? BossLieutenants[(State.RivalWaveNumber / 3) % BossLieutenants.Num()] : FString();
	P.Name = FString::Printf(TEXT("%s%s (W%d)"), bBossWave ? TEXT("[BOSS] ") : TEXT(""), *Names[FMath::RandRange(0, Names.Num() - 1)], State.RivalWaveNumber);
	P.District = Districts[FMath::RandRange(0, Districts.Num() - 1)];
	P.Kind = static_cast<ECartelPlotKind>(FMath::RandRange(0, 4));
	P.OwnerFaction = Faction;
	P.Tier = WaveTier;
	P.DailyDirtyIncome = (300 + WaveTier * 340 + State.RivalWaveNumber * 60) * (bBossWave ? 2 : 1);
	P.DailyWashCapBonus = (P.Kind == ECartelPlotKind::Shopfront || P.Kind == ECartelPlotKind::Nightclub || P.Kind == ECartelPlotKind::TechFront) ? WaveTier * 950 : 0;
	P.RecruitCapBonus = (P.Kind == ECartelPlotKind::Warehouse) ? (3 + WaveTier * 2) : (1 + WaveTier);
	P.BribeCostDirty = (1800 + WaveTier * 2400 + State.RivalWaveNumber * 450) * (bBossWave ? 2 : 1);
	P.GarrisonPower = 24 + WaveTier * 20 + State.RivalWaveNumber * 6 + (bBossWave ? 24 : 0);
	P.DefenseLevel = WaveTier + (bBossWave ? 1 : 0);
	P.bProceduralWave = true;
	const int32 DefCount = FMath::Clamp(1 + WaveTier / 2 + (bBossWave ? 1 : 0), 1, 4);
	for (int32 i = 0; i < DefCount; ++i)
	{
		const ECartelWealthTier DT = (bBossWave && i == 0)
			? ECartelWealthTier::Tycoon
			: ((WaveTier >= 5) ? ECartelWealthTier::Tycoon : (WaveTier >= 4 ? ECartelWealthTier::Elite : (WaveTier >= 3 ? ECartelWealthTier::Wealthy : ECartelWealthTier::WorkingClass)));
		FCartelCitizenProfile Def = GenerateCitizenProfile(DT, Faction, FMath::Clamp(WaveTier * 2 + State.RivalWaveNumber / 3, 1, 15));
		if (bBossWave && i == 0) { Def.Name = P.BossLieutenantName; Def.JobTitle = TEXT("Rival Lieutenant"); }
		P.Defenders.Add(Def);
	}
	State.TakeoverPlots.Add(P);

	const FString Msg = bBossWave
		? FString::Printf(TEXT("BOSS STRONGHOLD: %s led by %s (%s Tier %d | Tycoon defender!)"), *P.Name, *P.BossLieutenantName, *P.OwnerFaction, P.Tier)
		: FString::Printf(TEXT("New Rival Stronghold: %s (%s Tier %d | %d defenders)"), *P.Name, *P.OwnerFaction, P.Tier, P.Defenders.Num());
	LogActivity(Msg, bBossWave ? ECartelToastTone::Error : ECartelToastTone::Warning);
	if (!bSilent || bBossWave)
	{
		PushToast(bBossWave ? TEXT("BOSS LIEUTENANT ARRIVED!") : TEXT("Rival Crew Arrived!"), Msg, bBossWave ? ECartelToastTone::Error : ECartelToastTone::Warning, 5.5);
	}
	BumpRevision();
}

int32 UCartelGameSubsystem::GetMaxRecruitCapacity() const
{
	int32 Cap = 4; // Starter street squad cap
	if (State.bOwnsLaundromat) Cap += 2;
	if (State.bOwnsGrowHouse) Cap += 2;
	if (State.bOwnsWarehouse) Cap += 8;
	if (State.bOwnsMansion) Cap += 6;
	if (State.WarehouseTier == 1) Cap += 5;
	else if (State.WarehouseTier == 2) Cap += 15;
	else if (State.WarehouseTier >= 3) Cap += 50;
	for (const FCartelTakeoverPlot& P : State.TakeoverPlots)
	{
		if (P.OwnerFaction.Equals(TEXT("Player"), ESearchCase::IgnoreCase)) Cap += P.RecruitCapBonus;
	}
	return Cap;
}

bool UCartelGameSubsystem::CanHireCitizen(const FCartelCitizenProfile& C, FString& OutReason) const
{
	if (State.RecruitedCrew.Num() >= GetMaxRecruitCapacity())
	{
		OutReason = FString::Printf(TEXT("Roster full (%d/%d) — buy Warehouse or seize plots"), State.RecruitedCrew.Num(), GetMaxRecruitCapacity());
		return false;
	}
	if (State.Reputation < C.MinReputationReq)
	{
		OutReason = FString::Printf(TEXT("Needs Rep %d (you %d)"), C.MinReputationReq, State.Reputation);
		return false;
	}
	if (State.CharismaStat < C.MinCharismaReq)
	{
		OutReason = FString::Printf(TEXT("Needs Charisma %d (you %d)"), C.MinCharismaReq, State.CharismaStat);
		return false;
	}
	const int32 EffectiveHome = State.bOwnsMansion ? 4 : FMath::Max(State.HomeTier, State.bOwnsLaundromat ? 1 : 0);
	if (EffectiveHome < C.MinHomeTierReq)
	{
		static const TCHAR* HomeNames[] = { TEXT("Street"), TEXT("Room"), TEXT("Apartment"), TEXT("House"), TEXT("Mansion") };
		OutReason = FString::Printf(TEXT("Needs %s tier home"), HomeNames[FMath::Clamp(C.MinHomeTierReq, 0, 4)]);
		return false;
	}
	if (State.CashClean < C.HireFeeClean)
	{
		OutReason = FString::Printf(TEXT("Needs %s Clean"), *FormatMoney(C.HireFeeClean));
		return false;
	}
	OutReason = TEXT("Ready to hire");
	return true;
}

bool UCartelGameSubsystem::CanAssignRecruitToRole(const FCartelCitizenProfile& C, ECartelRecruitRole Role, FString& OutReason) const
{
	const bool bHighStatus = (C.WealthTier >= ECartelWealthTier::Wealthy);
	if (bHighStatus && (Role == ECartelRecruitRole::StreetRunner || Role == ECartelRecruitRole::WarehousePacker))
	{
		OutReason = FString::Printf(TEXT("%s recruits refuse low-tier %s work!"), *GetWealthTierLabel(C.WealthTier), *GetRecruitRoleLabel(Role));
		return false;
	}
	if (Role == ECartelRecruitRole::BusinessExec && C.WealthTier < ECartelWealthTier::MiddleClass && C.FinanceSkill < 45)
	{
		OutReason = TEXT("Biz Exec needs Middle+ status or Finance 45+");
		return false;
	}
	if (Role == ECartelRecruitRole::SyndicateBroker && C.WealthTier < ECartelWealthTier::Wealthy && C.Charisma < 45)
	{
		OutReason = TEXT("Broker needs Wealthy+ status or Charisma 45+");
		return false;
	}
	OutReason = TEXT("OK");
	return true;
}

bool UCartelGameSubsystem::HireCitizenById(const FString& CitizenId)
{
	for (int32 i = 0; i < State.AvailableCitizens.Num(); ++i)
	{
		if (State.AvailableCitizens[i].CitizenId != CitizenId) continue;
		FString Reason;
		if (!CanHireCitizen(State.AvailableCitizens[i], Reason))
		{
			PushToast(TEXT("Cannot Recruit Yet"), FString::Printf(TEXT("%s: %s"), *State.AvailableCitizens[i].Name, *Reason), ECartelToastTone::Warning, 4.5);
			return false;
		}
		FCartelCitizenProfile Rec = State.AvailableCitizens[i];
		State.CashClean -= Rec.HireFeeClean;
		Rec.bHired = true;
		if (Rec.WealthTier >= ECartelWealthTier::Wealthy) Rec.AssignedRole = ECartelRecruitRole::BusinessExec;
		else if (Rec.Protection >= 25 || Rec.Muscle >= 25) Rec.AssignedRole = ECartelRecruitRole::Bodyguard;
		else Rec.AssignedRole = ECartelRecruitRole::StreetRunner;
		State.RecruitedCrew.Add(Rec);
		State.AvailableCitizens.RemoveAt(i);
		SyncPlotGuardActors();
		PlayCartelSfx(TEXT("upgrade"));
		SaveSlot(State.ActiveSaveSlot, true);
		const FString Msg = FString::Printf(TEXT("Hired %s [%s Lv%d] as %s (-%s Clean)."), *Rec.Name, *GetWealthTierLabel(Rec.WealthTier), Rec.Level, *GetRecruitRoleLabel(Rec.AssignedRole), *FormatMoney(Rec.HireFeeClean));
		LogActivity(Msg, ECartelToastTone::Success);
		PushToast(TEXT("Recruit Hired!"), Msg, ECartelToastTone::Success, 4.5);
		BumpRevision();
		return true;
	}
	return false;
}

bool UCartelGameSubsystem::FireRecruitById(const FString& CitizenId)
{
	for (int32 i = 0; i < State.RecruitedCrew.Num(); ++i)
	{
		if (State.RecruitedCrew[i].CitizenId != CitizenId) continue;
		const FString Name = State.RecruitedCrew[i].Name;
		State.RecruitedCrew.RemoveAt(i);
		SyncPlotGuardActors();
		SaveSlot(State.ActiveSaveSlot, true);
		LogActivity(FString::Printf(TEXT("Fired %s from crew roster."), *Name), ECartelToastTone::Info);
		PushToast(TEXT("Recruit Dismissed"), FString::Printf(TEXT("%s removed from roster (%d/%d slots)."), *Name, State.RecruitedCrew.Num(), GetMaxRecruitCapacity()), ECartelToastTone::Info, 3.5);
		BumpRevision();
		return true;
	}
	return false;
}

bool UCartelGameSubsystem::CycleRecruitRole(const FString& CitizenId)
{
	for (FCartelCitizenProfile& R : State.RecruitedCrew)
	{
		if (R.CitizenId != CitizenId) continue;
		const int32 StartIdx = static_cast<int32>(R.AssignedRole);
		for (int32 Step = 1; Step <= 7; ++Step)
		{
			const ECartelRecruitRole Cand = static_cast<ECartelRecruitRole>((StartIdx + Step) % 8);
			FString Reason;
			if (CanAssignRecruitToRole(R, Cand, Reason))
			{
				R.AssignedRole = Cand;
				SyncPlotGuardActors();
				SaveSlot(State.ActiveSaveSlot, true);
				PushToast(TEXT("Role Assigned"), FString::Printf(TEXT("%s [%s] -> %s"), *R.Name, *GetWealthTierLabel(R.WealthTier), *GetRecruitRoleLabel(Cand)), ECartelToastTone::Success, 3.0);
				BumpRevision();
				return true;
			}
		}
	}
	return false;
}

bool UCartelGameSubsystem::BoostRecruitLoyalty(const FString& CitizenId)
{
	const int32 Cost = 150;
	if (State.CashClean < Cost)
	{
		PushToast(TEXT("Need $150 Clean"), TEXT("Loyalty bonuses require clean cash."), ECartelToastTone::Warning, 3.5);
		return false;
	}
	for (FCartelCitizenProfile& R : State.RecruitedCrew)
	{
		if (R.CitizenId != CitizenId) continue;
		State.CashClean -= Cost;
		R.Loyalty = FMath::Min(100, R.Loyalty + 22);
		PlayCartelSfx(TEXT("deal"));
		SaveSlot(State.ActiveSaveSlot, true);
		PushToast(TEXT("Loyalty Boosted!"), FString::Printf(TEXT("%s Loyalty is now %d%%."), *R.Name, R.Loyalty), ECartelToastTone::Success, 3.0);
		BumpRevision();
		return true;
	}
	return false;
}

bool UCartelGameSubsystem::HealRecruitById(const FString& CitizenId)
{
	const int32 Cost = 100;
	if (State.CashClean < Cost)
	{
		PushToast(TEXT("Need $100 Clean"), TEXT("Medical patch costs $100 Clean."), ECartelToastTone::Warning, 3.5);
		return false;
	}
	for (FCartelCitizenProfile& R : State.RecruitedCrew)
	{
		if (R.CitizenId != CitizenId) continue;
		State.CashClean -= Cost;
		R.Hp = R.MaxHp;
		R.bBusted = false;
		SaveSlot(State.ActiveSaveSlot, true);
		PushToast(TEXT("Recruit Ready!"), FString::Printf(TEXT("%s healed to %d/%d HP."), *R.Name, R.Hp, R.MaxHp), ECartelToastTone::Success, 3.0);
		BumpRevision();
		return true;
	}
	return false;
}

bool UCartelGameSubsystem::AttackTakeoverPlot(const FString& PlotId, bool bBribe)
{
	for (FCartelTakeoverPlot& P : State.TakeoverPlots)
	{
		if (P.PlotId != PlotId) continue;
		if (P.OwnerFaction.Equals(TEXT("Player"), ESearchCase::IgnoreCase))
		{
			PushToast(TEXT("Already Owned"), FString::Printf(TEXT("%s is already under your control!"), *P.Name), ECartelToastTone::Info, 3.0);
			return false;
		}
		if (bBribe)
		{
			if (State.CashDirty < P.BribeCostDirty)
			{
				PushToast(TEXT("Need More Dirty Cash"), FString::Printf(TEXT("Buying out %s costs %s Dirty."), *P.Name, *FormatMoney(P.BribeCostDirty)), ECartelToastTone::Warning, 4.0);
				return false;
			}
			State.CashDirty -= P.BribeCostDirty;
		}
		else
		{
			const int32 SquadPower = State.CombatStat + State.WeaponTier * 9 + State.SecurityLevel * 6 + GetTotalBodyguardPower() + State.RecruitedCrew.Num() * 4;
			const int32 RollBonus = FMath::RandRange(-8, 16);
			if (SquadPower + RollBonus < P.GarrisonPower)
			{
				const int32 Fine = FMath::Min(State.CashDirty, 150 * P.Tier);
				State.CashDirty -= Fine;
				State.Heat = FMath::Min(100.0, State.Heat + 10.0 * GetHeatMultiplier());
				PlayCartelSfx(TEXT("fail"));
				LogActivity(FString::Printf(TEXT("Assault on %s failed! (%d vs %d garrison, -$%d)"), *P.Name, SquadPower + RollBonus, P.GarrisonPower, Fine), ECartelToastTone::Error);
				PushToast(TEXT("Takeover Repelled!"), FString::Printf(TEXT("Power %d vs Garrison %d! Hire Bodyguards or Bribe (%s)."), SquadPower, P.GarrisonPower, *FormatMoney(P.BribeCostDirty)), ECartelToastTone::Error, 5.0);
				BumpRevision();
				return false;
			}
			State.CombatStat = FMath::Min(100, State.CombatStat + 2);
			State.Heat = FMath::Min(100.0, State.Heat + 12.0 * GetHeatMultiplier());
		}

		// VICTORY: transfer plot ownership + loot + SURVIVING ENEMY RECRUITS + BOSS REWARDS!
		const FString OldFaction = P.OwnerFaction;
		const bool bWasBoss = P.bIsBossStronghold;
		P.OwnerFaction = TEXT("Player");
		P.RaidCooldownDays = 2;
		int32 LootDirty = 350 * P.Tier + FMath::RandRange(100, 450);
		FString BossBonusText;
		if (bWasBoss)
		{
			State.BossesDefeatedCount += 1;
			LootDirty = static_cast<int32>(FMath::RoundToInt(static_cast<double>(LootDirty) * 1.5));
			State.CashClean += 1000;
			if (State.WeaponTier < 5)
			{
				State.WeaponTier += 1;
				BossBonusText = FString::Printf(TEXT(" [BOSS BONUS: +$1,000 Clean & Weapon Tier %d!]"), State.WeaponTier);
			}
			else
			{
				BossBonusText = TEXT(" [BOSS BONUS: +$1,000 Clean!]");
			}
			P.bIsBossStronghold = false;
		}
		State.CashDirty += LootDirty;
		State.TotalDirtyEarned += LootDirty;
		State.RawUnits += 2 * P.Tier;
		State.Reputation += (bWasBoss ? 8 : 4) * P.Tier;
		State.PlotsTakenOverCount += 1;

		int32 Captured = 0;
		for (FCartelCitizenProfile D : P.Defenders)
		{
			if (!bBribe && FMath::RandRange(1, 100) <= 30 && Captured > 0) continue; // Some fall in combat, survivors join you!
			D.bHired = true;
			D.bCapturedFromRival = true;
			D.Loyalty = FMath::RandRange(45, 62);
			D.bLoyaltyQuestActive = (D.Loyalty < 55);
			D.Hp = FMath::Max(35, D.MaxHp / 2);
			D.AssignedPlotId = P.PlotId;
			D.AssignedRole = (D.WealthTier >= ECartelWealthTier::Wealthy) ? ECartelRecruitRole::BusinessExec : ECartelRecruitRole::PlotGuard;
			State.RecruitedCrew.Add(D);
			++Captured;
			State.RecruitsCapturedCount += 1;
		}
		P.Defenders.Empty();

		ApplyPlotBannerVisuals();
		if (GetRivalPlotCount() == 0)
		{
			SpawnRivalWavePlot(true);
		}
		PlayCartelSfx(TEXT("upgrade"));
		SaveSlot(State.ActiveSaveSlot, true);
		const FString Msg = FString::Printf(TEXT("Seized %s from %s! +%s Dirty, +%d Raw, %d recruit(s) transferred!%s"), *P.Name, *OldFaction, *FormatMoney(LootDirty), 2 * P.Tier, Captured, *BossBonusText);
		LogActivity(Msg, ECartelToastTone::Success);
		PushToast(bWasBoss ? TEXT("BOSS STRONGHOLD CAPTURED!") : TEXT("PLOT CAPTURED!"), Msg, ECartelToastTone::Success, 6.5);
		BumpRevision();
		return true;
	}
	return false;
}

TArray<FCartelCitizenProfile> UCartelGameSubsystem::GetProximityRecruits(UWorld* /*World*/, int32 MaxCount) const
{
	// Compact proximity-safe display: always prioritize Bodyguards & active plot leads, capped at MaxCount (3)
	// so hiring 50+ recruits never clutters the screen! Full roster lives inside Manage Crew / Recruits.
	TArray<FCartelCitizenProfile> Out;
	for (const FCartelCitizenProfile& R : State.RecruitedCrew)
	{
		if (R.AssignedRole == ECartelRecruitRole::Bodyguard && Out.Num() < MaxCount) Out.Add(R);
	}
	for (const FCartelCitizenProfile& R : State.RecruitedCrew)
	{
		if (R.AssignedRole != ECartelRecruitRole::Bodyguard && Out.Num() < MaxCount) Out.Add(R);
	}
	return Out;
}

int32 UCartelGameSubsystem::GetTotalBodyguardPower() const
{
	int32 Power = State.bHasBodyguard ? 12 : 0;
	for (const FCartelCitizenProfile& R : State.RecruitedCrew)
	{
		if (!R.bBusted && R.AssignedRole == ECartelRecruitRole::Bodyguard)
		{
			Power += FMath::Max(4, R.Protection / 3 + R.Weapons / 4 + R.WeaponTier * 3);
		}
	}
	return Power;
}

int32 UCartelGameSubsystem::GetTotalExecWashBonus() const
{
	int32 Bonus = 0;
	for (const FCartelCitizenProfile& R : State.RecruitedCrew)
	{
		if (!R.bBusted && R.AssignedRole == ECartelRecruitRole::BusinessExec)
		{
			Bonus += 350 + R.FinanceSkill * 18;
		}
	}
	return Bonus;
}

double UCartelGameSubsystem::GetTotalBrokerDealMultiplier() const
{
	double Mult = 1.0;
	for (const FCartelCitizenProfile& R : State.RecruitedCrew)
	{
		if (!R.bBusted && R.AssignedRole == ECartelRecruitRole::SyndicateBroker)
		{
			Mult += 0.06 + static_cast<double>(R.Charisma) * 0.0025;
		}
	}
	return FMath::Min(Mult, 2.5);
}

int32 UCartelGameSubsystem::GetTotalPlotIncomePerDay() const
{
	int32 Income = 0;
	for (const FCartelTakeoverPlot& P : State.TakeoverPlots)
	{
		if (P.OwnerFaction.Equals(TEXT("Player"), ESearchCase::IgnoreCase)) Income += P.DailyDirtyIncome;
	}
	return Income;
}

int32 UCartelGameSubsystem::GetOwnedPlotCount() const
{
	int32 N = 0;
	for (const FCartelTakeoverPlot& P : State.TakeoverPlots)
	{
		if (P.OwnerFaction.Equals(TEXT("Player"), ESearchCase::IgnoreCase)) ++N;
	}
	return N;
}

int32 UCartelGameSubsystem::GetRivalPlotCount() const
{
	int32 N = 0;
	for (const FCartelTakeoverPlot& P : State.TakeoverPlots)
	{
		if (!P.OwnerFaction.Equals(TEXT("Player"), ESearchCase::IgnoreCase)) ++N;
	}
	return N;
}

bool UCartelGameSubsystem::GetCitizenProfileByName(const FString& NpcName, FCartelCitizenProfile& OutProfile) const
{
	for (const FCartelCitizenProfile& C : State.AvailableCitizens)
	{
		if (C.Name.Equals(NpcName, ESearchCase::IgnoreCase))
		{
			OutProfile = C;
			return true;
		}
	}
	return false;
}

FString UCartelGameSubsystem::GetPropertiesSummaryText() const
{
	return FString::Printf(
		TEXT("Laundromat: %s  |  Grow House: %s  |  Warehouse: %s  |  Mansion: %s  |  Airport: %s  |  Plane: %s\nRecruit Capacity: %d / %d  |  Owned Plots: %d  |  Daily Plot Income: %s Dirty  |  Exec Wash Bonus: +%s/day\nDistrict Heat: %s"),
		State.bOwnsLaundromat ? TEXT("OWNED") : TEXT("$5,000 Clean"),
		State.bOwnsGrowHouse ? TEXT("OWNED") : TEXT("$12,000 Clean"),
		State.bOwnsWarehouse ? TEXT("OWNED") : TEXT("$28,000 Clean"),
		State.bOwnsMansion ? TEXT("OWNED") : TEXT("$65,000 Clean"),
		State.bOwnsAirport ? TEXT("OWNED") : TEXT("$45,000 Clean"),
		State.bOwnsPlane ? TEXT("OWNED") : TEXT("$25,000 Clean"),
		State.RecruitedCrew.Num(),
		GetMaxRecruitCapacity(),
		GetOwnedPlotCount(),
		*FormatMoney(GetTotalPlotIncomePerDay()),
		*FormatMoney(GetTotalExecWashBonus()),
		*GetAllDistrictHeatSummary());
}

FString UCartelGameSubsystem::GetRoutesSummaryText() const
{
	return FString::Printf(
		TEXT("Demand Spike: %s  |  Event: %s\nBroker Mult: %.2fx  |  Bodyguard Power: +%d  |  Errands: %d/3  |  Flight: %s\nDistrict Heat: %s"),
		*State.MarketEventTitle,
		*State.ActiveEventTitle,
		GetTotalBrokerDealMultiplier(),
		GetTotalBodyguardPower(),
		State.ErrandsCompletedToday,
		State.bSmugglingRunDoneToday ? TEXT("FLOWN") : (State.bOwnsPlane ? TEXT("READY") : TEXT("NEED PLANE")),
		*GetAllDistrictHeatSummary());
}

double UCartelGameSubsystem::GetDistrictHeat(const FString& DistrictName) const
{
	if (DistrictName == TEXT("Warehouses")) return State.HeatWarehouses;
	if (DistrictName == TEXT("Mansion")) return State.HeatMansion;
	if (DistrictName == TEXT("Airport")) return State.HeatAirport;
	return State.HeatMainCity;
}

void UCartelGameSubsystem::AddDistrictHeat(const FString& DistrictName, double Delta)
{
	double* Target = &State.HeatMainCity;
	if (DistrictName == TEXT("Warehouses")) Target = &State.HeatWarehouses;
	else if (DistrictName == TEXT("Mansion")) Target = &State.HeatMansion;
	else if (DistrictName == TEXT("Airport")) Target = &State.HeatAirport;
	*Target = FMath::Clamp(*Target + Delta, 0.0, 100.0);
	if (DistrictName == State.CurrentZoneName) State.Heat = *Target;
}

FString UCartelGameSubsystem::GetAllDistrictHeatSummary() const
{
	return FString::Printf(TEXT("City %d%%  •  Docks %d%%  •  Mansion %d%%  •  Airport %d%%"),
		static_cast<int32>(FMath::RoundToInt(State.HeatMainCity)),
		static_cast<int32>(FMath::RoundToInt(State.HeatWarehouses)),
		static_cast<int32>(FMath::RoundToInt(State.HeatMansion)),
		static_cast<int32>(FMath::RoundToInt(State.HeatAirport)));
}

FString UCartelGameSubsystem::GetSecurityUpgradeLabel(int32 Level)
{
	switch (Level)
	{
	case 1: return TEXT("CCTV");
	case 2: return TEXT("Shutters");
	case 3: return TEXT("Turrets");
	default: return TEXT("Open");
	}
}

int32 UCartelGameSubsystem::GetPlotDefenseUpgradeCost(int32 CurrentLevel) const
{
	if (CurrentLevel == 0) return 900;
	if (CurrentLevel == 1) return 2200;
	if (CurrentLevel == 2) return 4200;
	return 0;
}

bool UCartelGameSubsystem::UpgradePlotDefense(const FString& PlotId)
{
	for (FCartelTakeoverPlot& P : State.TakeoverPlots)
	{
		if (P.PlotId != PlotId) continue;
		if (!P.OwnerFaction.Equals(TEXT("Player"), ESearchCase::IgnoreCase))
		{
			PushToast(TEXT("Not Owned"), TEXT("Capture this plot before upgrading its defenses."), ECartelToastTone::Warning, 3.5);
			return false;
		}
		if (P.SecurityUpgradeLevel >= 3)
		{
			PushToast(TEXT("Max Defense"), FString::Printf(TEXT("%s already has full Turrets & Alarms!"), *P.Name), ECartelToastTone::Info, 3.0);
			return false;
		}
		const int32 Cost = GetPlotDefenseUpgradeCost(P.SecurityUpgradeLevel);
		if (State.CashClean < Cost)
		{
			PushToast(TEXT("Need More Clean Cash"), FString::Printf(TEXT("%s upgrade costs %s Clean."), *GetSecurityUpgradeLabel(P.SecurityUpgradeLevel + 1), *FormatMoney(Cost)), ECartelToastTone::Warning, 4.0);
			return false;
		}
		State.CashClean -= Cost;
		P.SecurityUpgradeLevel += 1;
		P.DefenseLevel += 1;
		PlayCartelSfx(TEXT("upgrade"));
		SaveSlot(State.ActiveSaveSlot, true);
		const FString Msg = FString::Printf(TEXT("%s upgraded to %s (Def Lv%d, raid risk slashed!)."), *P.Name, *GetSecurityUpgradeLabel(P.SecurityUpgradeLevel), P.DefenseLevel);
		LogActivity(Msg, ECartelToastTone::Success);
		PushToast(TEXT("Plot Hardened!"), Msg, ECartelToastTone::Success, 4.5);
		BumpRevision();
		return true;
	}
	return false;
}

bool UCartelGameSubsystem::CompleteLoyaltyMission(const FString& CitizenId)
{
	for (FCartelCitizenProfile& R : State.RecruitedCrew)
	{
		if (R.CitizenId != CitizenId) continue;
		if (!R.bLoyaltyQuestActive && R.Loyalty >= 80)
		{
			PushToast(TEXT("Already Loyal"), FString::Printf(TEXT("%s is loyal (%d%%) — no trust mission needed."), *R.Name, R.Loyalty), ECartelToastTone::Info, 3.0);
			return false;
		}
		const int32 Gain = FMath::RandRange(20, 28);
		R.Loyalty = FMath::Min(100, R.Loyalty + Gain);
		R.bLoyaltyQuestActive = false;
		State.LoyaltyQuestsCompleted += 1;
		State.CharismaStat = FMath::Min(100, State.CharismaStat + 1);
		State.CashDirty += 180;
		State.TotalDirtyEarned += 180;
		PlayCartelSfx(TEXT("deal"));
		SaveSlot(State.ActiveSaveSlot, true);
		const FString Msg = FString::Printf(TEXT("Trust quest done for %s! +%d Loyalty (%d%%), +$180 Dirty intel tip, +1 Charisma."), *R.Name, Gain, R.Loyalty);
		LogActivity(Msg, ECartelToastTone::Success);
		PushToast(TEXT("Loyalty Earned!"), Msg, ECartelToastTone::Success, 4.5);
		BumpRevision();
		return true;
	}
	return false;
}

void UCartelGameSubsystem::ApplyPlotBannerVisuals()
{
	if (!CachedWorld.IsValid()) return;
	TArray<AActor*> Boxes;
	UGameplayStatics::GetAllActorsOfClass(CachedWorld.Get(), AStaticMeshActor::StaticClass(), Boxes);
	for (AActor* A : Boxes)
	{
		AStaticMeshActor* Sm = Cast<AStaticMeshActor>(A);
		if (!Sm || !Sm->GetStaticMeshComponent()) continue;
		FString BannerKey;
		for (const FName& Tag : Sm->Tags)
		{
			const FString Ts = Tag.ToString();
			if (Ts.StartsWith(TEXT("CL_Banner_")))
			{
				BannerKey = Ts.RightChop(10);
				break;
			}
		}
		if (BannerKey.IsEmpty()) continue;

		FLinearColor Col(0.92f, 0.20f, 0.18f, 1.0f); // Rival red default
		for (const FCartelTakeoverPlot& P : State.TakeoverPlots)
		{
			const FString CompactPlot = P.Name.Replace(TEXT(" "), TEXT(""));
			if (CompactPlot.Contains(BannerKey) || BannerKey.Contains(CompactPlot.Left(6)))
			{
				if (P.OwnerFaction.Equals(TEXT("Player"), ESearchCase::IgnoreCase))
					Col = FLinearColor(0.18f, 0.90f, 0.44f, 1.0f); // Owned emerald
				else if (P.bIsBossStronghold)
					Col = FLinearColor(0.98f, 0.74f, 0.14f, 1.0f); // Boss gold
				break;
			}
		}
		// Base-game hub plot banners
		if (BannerKey == TEXT("Laundromat") && State.bOwnsLaundromat) Col = FLinearColor(0.18f, 0.90f, 0.44f, 1.0f);
		else if (BannerKey == TEXT("GrowHouse") && State.bOwnsGrowHouse) Col = FLinearColor(0.18f, 0.90f, 0.44f, 1.0f);
		else if (BannerKey == TEXT("Warehouse") && State.bOwnsWarehouse) Col = FLinearColor(0.18f, 0.90f, 0.44f, 1.0f);
		else if (BannerKey == TEXT("Mansion") && State.bOwnsMansion) Col = FLinearColor(0.18f, 0.90f, 0.44f, 1.0f);
		else if (BannerKey == TEXT("Safehouse")) Col = FLinearColor(0.24f, 0.78f, 1.0f, 1.0f);

		if (UMaterialInstanceDynamic* Mid = Sm->GetStaticMeshComponent()->CreateAndSetMaterialInstanceDynamic(0))
		{
			Mid->SetVectorParameterValue(TEXT("Color"), Col);
			Mid->SetVectorParameterValue(TEXT("BaseColor"), Col);
		}
	}
}

void UCartelGameSubsystem::SyncPlotGuardActors()
{
	if (!CachedWorld.IsValid()) return;
	UWorld* World = CachedWorld.Get();

	// Idempotent rebuild: remove previous physical plot guard actors
	TArray<AActor*> ExistingNpcs;
	UGameplayStatics::GetAllActorsOfClass(World, ACartelNPC::StaticClass(), ExistingNpcs);
	for (AActor* A : ExistingNpcs)
	{
		if (A && A->Tags.Contains(FName(TEXT("CL_PlotGuard"))))
		{
			A->Destroy();
		}
	}

	// Collect active PlotGuard recruits (non-busted)
	TArray<FCartelCitizenProfile> Guards;
	for (const FCartelCitizenProfile& R : State.RecruitedCrew)
	{
		if (!R.bBusted && R.AssignedRole == ECartelRecruitRole::PlotGuard)
		{
			Guards.Add(R);
		}
	}
	if (Guards.Num() == 0) return;

	// Locate owned plot/hub banner positions across the current map
	TArray<AActor*> Boxes;
	UGameplayStatics::GetAllActorsOfClass(World, AStaticMeshActor::StaticClass(), Boxes);
	TArray<FVector> OwnedAnchorPts;
	for (AActor* A : Boxes)
	{
		AStaticMeshActor* Sm = Cast<AStaticMeshActor>(A);
		if (!Sm) continue;
		FString BannerKey;
		for (const FName& Tag : Sm->Tags)
		{
			const FString Ts = Tag.ToString();
			if (Ts.StartsWith(TEXT("CL_Banner_")))
			{
				BannerKey = Ts.RightChop(10);
				break;
			}
		}
		if (BannerKey.IsEmpty()) continue;

		bool bOwned = false;
		for (const FCartelTakeoverPlot& P : State.TakeoverPlots)
		{
			if (!P.OwnerFaction.Equals(TEXT("Player"), ESearchCase::IgnoreCase)) continue;
			const FString CompactPlot = P.Name.Replace(TEXT(" "), TEXT(""));
			if (CompactPlot.Contains(BannerKey) || BannerKey.Contains(CompactPlot.Left(6)))
			{
				bOwned = true;
				break;
			}
		}
		if (!bOwned)
		{
			if (BannerKey == TEXT("Laundromat") && State.bOwnsLaundromat) bOwned = true;
			else if (BannerKey == TEXT("GrowHouse") && State.bOwnsGrowHouse) bOwned = true;
			else if (BannerKey == TEXT("Warehouse") && State.bOwnsWarehouse) bOwned = true;
			else if (BannerKey == TEXT("Mansion") && State.bOwnsMansion) bOwned = true;
			else if (BannerKey == TEXT("Safehouse")) bOwned = true;
		}
		if (bOwned) OwnedAnchorPts.Add(Sm->GetActorLocation());
	}
	if (OwnedAnchorPts.Num() == 0) return;

	// Spawn physical guard NPCs evenly outside owned plot doorways (max 2 per anchor, 12 total for crisp FPS)
	const int32 SpawnCount = FMath::Min3(Guards.Num(), OwnedAnchorPts.Num() * 2, 12);
	for (int32 i = 0; i < SpawnCount; ++i)
	{
		const FCartelCitizenProfile& G = Guards[i];
		const FVector Anchor = OwnedAnchorPts[i % OwnedAnchorPts.Num()];
		const int32 SlotAtPlot = i / OwnedAnchorPts.Num();
		const FVector SideOffset = (SlotAtPlot == 0) ? FVector(210.f, -110.f, 0.f) : FVector(-210.f, -110.f, 0.f);
		const FVector PatrolA = FCartelRealAssets::SnapPointToGround(World, Anchor + SideOffset, Anchor.Z);
		const FVector PatrolB = FCartelRealAssets::SnapPointToGround(World, Anchor + SideOffset + FVector(0.f, 220.f, 0.f), Anchor.Z);

		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		ACartelNPC* Npc = World->SpawnActor<ACartelNPC>(PatrolA + FVector(0.f, 0.f, 92.f), FRotator::ZeroRotator, Params);
		if (Npc)
		{
			Npc->Tags.Add(FName(TEXT("CL_PlotGuard")));
			Npc->SetCitizenId(G.CitizenId);
			Npc->ConfigureNpc(ECartelNpcRole::Crew, G.Name, { PatrolA, PatrolB });
		}
	}
}

int32 UCartelGameSubsystem::GetPlotGuardCount(const FString& PlotId) const
{
	int32 Count = 0;
	for (const FCartelCitizenProfile& R : State.RecruitedCrew)
	{
		if (!R.bBusted && R.AssignedRole == ECartelRecruitRole::PlotGuard && R.AssignedPlotId == PlotId)
		{
			++Count;
		}
	}
	return Count;
}

void UCartelGameSubsystem::GetDistrictPlotCounts(const FString& DistrictName, int32& OutOwned, int32& OutRival, bool& OutHasBoss) const
{
	OutOwned = 0;
	OutRival = 0;
	OutHasBoss = false;
	for (const FCartelTakeoverPlot& P : State.TakeoverPlots)
	{
		const bool bMatches =
			(DistrictName == TEXT("MainCity") && (P.District == TEXT("MainCity") || P.District == TEXT("Downtown") || P.District == TEXT("Suburbs") || P.District.IsEmpty())) ||
			(DistrictName == TEXT("Warehouses") && (P.District == TEXT("Warehouses") || P.District == TEXT("Docks") || P.District == TEXT("Industrial"))) ||
			(DistrictName == TEXT("Mansion") && (P.District == TEXT("Mansion") || P.District == TEXT("Hillside"))) ||
			(DistrictName == TEXT("Airport") && (P.District == TEXT("Airport") || P.District == TEXT("Airfield")));
		if (!bMatches) continue;
		if (P.OwnerFaction.Equals(TEXT("Player"), ESearchCase::IgnoreCase))
		{
			++OutOwned;
		}
		else
		{
			++OutRival;
			if (P.bIsBossStronghold) OutHasBoss = true;
		}
	}
}

FString UCartelGameSubsystem::GetHomeTierLabel(int32 Tier)
{
	switch (Tier)
	{
	case 0: return TEXT("Street");
	case 1: return TEXT("Motel Room");
	case 2: return TEXT("Apartment");
	case 3: return TEXT("Suburban House");
	default: return TEXT("Hillside Mansion");
	}
}

FString UCartelGameSubsystem::GetVehicleTierLabel(int32 Tier)
{
	switch (Tier)
	{
	case 0: return TEXT("On Foot (1.0x)");
	case 1: return TEXT("Sedan (1.1x)");
	case 2: return TEXT("Cargo Van (1.5x)");
	case 3: return TEXT("Armored SUV (1.8x)");
	case 4: return TEXT("Freight Lorry (3.0x)");
	default: return TEXT("Tour Coach (3.5x)");
	}
}

FString UCartelGameSubsystem::GetWeaponTierLabel(int32 Tier)
{
	switch (Tier)
	{
	case 0: return TEXT("Fists");
	case 1: return TEXT("Knife");
	case 2: return TEXT("Bat");
	case 3: return TEXT("Pistol");
	case 4: return TEXT("SMG");
	default: return TEXT("Rifle");
	}
}

int32 UCartelGameSubsystem::GetNextHomeTierCost() const
{
	if (State.HomeTier <= 0) return 800;
	if (State.HomeTier == 1) return 2800;
	if (State.HomeTier == 2) return 9500;
	if (State.HomeTier == 3) return 65000;
	return 0;
}

int32 UCartelGameSubsystem::GetNextVehicleTierCost() const
{
	if (State.VehicleTier <= 0) return 1200;
	if (State.VehicleTier == 1) return 3800;
	if (State.VehicleTier == 2) return 7500;
	if (State.VehicleTier == 3) return 18000;
	if (State.VehicleTier == 4) return 32000;
	return 0;
}

int32 UCartelGameSubsystem::GetNextWeaponTierCost() const
{
	if (State.WeaponTier <= 0) return 350;
	if (State.WeaponTier == 1) return 750;
	if (State.WeaponTier == 2) return 2200;
	if (State.WeaponTier == 3) return 5500;
	if (State.WeaponTier == 4) return 12000;
	return 0;
}

bool UCartelGameSubsystem::BuyCoreProperty(const FString& PropertyKey)
{
	if (PropertyKey == TEXT("Laundromat"))
	{
		if (State.bOwnsLaundromat) { PushToast(TEXT("Already Owned"), TEXT("Downtown Laundromat is already yours."), ECartelToastTone::Info, 2.5); return false; }
		if (State.CashClean < 5000) { PushToast(TEXT("Need $5,000 Clean"), TEXT("Laundromat costs $5,000 Clean Cash."), ECartelToastTone::Warning, 3.5); return false; }
		State.CashClean -= 5000;
		State.bOwnsLaundromat = true;
		State.Reputation += 2;
		ApplyCashPalletVisibility();
		ApplyCrewVisibility();
		ApplyTurfVisuals();
		PlayCartelSfx(TEXT("upgrade"));
		SaveSlot(State.ActiveSaveSlot, true);
		LogActivity(TEXT("Purchased Downtown Laundromat ($5,000 Clean) via Properties drawer!"), ECartelToastTone::Success);
		PushToast(TEXT("Laundromat Acquired!"), TEXT("12% wash rate unlocked! Crew Lookout & hub Cash Pallets active."), ECartelToastTone::Success, 5.0);
		BumpRevision();
		return true;
	}
	if (PropertyKey == TEXT("GrowHouse"))
	{
		if (State.bOwnsGrowHouse) { PushToast(TEXT("Already Owned"), TEXT("Suburban Grow House is already yours."), ECartelToastTone::Info, 2.5); return false; }
		if (State.CashClean < 12000) { PushToast(TEXT("Need $12,000 Clean"), TEXT("Grow House costs $12,000 Clean Cash."), ECartelToastTone::Warning, 3.5); return false; }
		State.CashClean -= 12000;
		State.bOwnsGrowHouse = true;
		State.Reputation += 3;
		ApplyCashPalletVisibility();
		ApplyTurfVisuals();
		PlayCartelSfx(TEXT("upgrade"));
		SaveSlot(State.ActiveSaveSlot, true);
		LogActivity(TEXT("Purchased Suburban Grow House ($12,000 Clean) via Properties drawer!"), ECartelToastTone::Success);
		PushToast(TEXT("Grow House Acquired!"), TEXT("+4 Raw overnight harvest & Grow House Cash Pallet unlocked."), ECartelToastTone::Success, 5.0);
		BumpRevision();
		return true;
	}
	if (PropertyKey == TEXT("Warehouse"))
	{
		if (State.bOwnsWarehouse) { PushToast(TEXT("Already Owned"), TEXT("Distribution Warehouse is already yours."), ECartelToastTone::Info, 2.5); return false; }
		if (State.CashClean < 28000) { PushToast(TEXT("Need $28,000 Clean"), TEXT("Warehouse costs $28,000 Clean Cash."), ECartelToastTone::Warning, 3.5); return false; }
		State.CashClean -= 28000;
		State.bOwnsWarehouse = true;
		State.Reputation += 5;
		ApplyCashPalletVisibility();
		ApplyTurfVisuals();
		PlayCartelSfx(TEXT("upgrade"));
		SaveSlot(State.ActiveSaveSlot, true);
		LogActivity(TEXT("Purchased Distribution Warehouse ($28,000 Clean) via Properties drawer!"), ECartelToastTone::Success);
		PushToast(TEXT("Warehouse Acquired!"), TEXT("Safe Hub & +8 Raw overnight wholesale drop unlocked!"), ECartelToastTone::Success, 5.0);
		BumpRevision();
		return true;
	}
	if (PropertyKey == TEXT("Mansion"))
	{
		if (State.bOwnsMansion) { PushToast(TEXT("Already Owned"), TEXT("Fortified Hillside Mansion is already yours."), ECartelToastTone::Info, 2.5); return false; }
		if (State.CashClean < 65000) { PushToast(TEXT("Need $65,000 Clean"), TEXT("Mansion costs $65,000 Clean Cash."), ECartelToastTone::Warning, 3.5); return false; }
		State.CashClean -= 65000;
		State.bOwnsMansion = true;
		State.HomeTier = FMath::Max(State.HomeTier, 4);
		State.bVictoryAchieved = true;
		State.Reputation += 10;
		ApplyCashPalletVisibility();
		ApplyTurfVisuals();
		PlayCartelSfx(TEXT("victory"));
		SaveSlot(State.ActiveSaveSlot, true);
		LogActivity(TEXT("EMPIRE COMPLETE! Purchased Fortified Hillside Mansion ($65,000 Clean)."), ECartelToastTone::Success);
		PushToast(TEXT("EMPIRE VICTORY!"), TEXT("Fortified Mansion acquired! 5% laundering & $5k/day auto-wash unlocked."), ECartelToastTone::Success, 7.0);
		OpenVictoryScreen();
		BumpRevision();
		return true;
	}
	return false;
}

bool UCartelGameSubsystem::BuyNextHomeTier()
{
	if (State.HomeTier >= 4)
	{
		PushToast(TEXT("Home Maxed"), TEXT("You already live in the Fortified Hillside Mansion!"), ECartelToastTone::Info, 2.5);
		return false;
	}
	const int32 Cost = GetNextHomeTierCost();
	if (State.CashClean < Cost)
	{
		PushToast(TEXT("Need Clean Cash"), FString::Printf(TEXT("Next home (%s) costs %s Clean."), *GetHomeTierLabel(State.HomeTier + 1), *FormatMoney(Cost)), ECartelToastTone::Warning, 3.5);
		return false;
	}
	if (State.HomeTier == 3)
	{
		return BuyCoreProperty(TEXT("Mansion"));
	}
	State.CashClean -= Cost;
	State.HomeTier += 1;
	State.Reputation += 2;
	PlayCartelSfx(TEXT("upgrade"));
	SaveSlot(State.ActiveSaveSlot, true);
	const FString Msg = FString::Printf(TEXT("Upgraded home to %s (-%s Clean)! Higher-tier citizens unlocked."), *GetHomeTierLabel(State.HomeTier), *FormatMoney(Cost));
	LogActivity(Msg, ECartelToastTone::Success);
	PushToast(TEXT("Home Upgraded!"), Msg, ECartelToastTone::Success, 4.5);
	BumpRevision();
	return true;
}

bool UCartelGameSubsystem::BuyNextVehicleTier()
{
	if (State.VehicleTier >= 5)
	{
		PushToast(TEXT("Fleet Maxed"), TEXT("You already own the top-tier Tour Coach!"), ECartelToastTone::Info, 2.5);
		return false;
	}
	const int32 Cost = GetNextVehicleTierCost();
	if (State.CashClean < Cost)
	{
		PushToast(TEXT("Need Clean Cash"), FString::Printf(TEXT("Next vehicle (%s) costs %s Clean."), *GetVehicleTierLabel(State.VehicleTier + 1), *FormatMoney(Cost)), ECartelToastTone::Warning, 3.5);
		return false;
	}
	State.CashClean -= Cost;
	State.VehicleTier += 1;
	State.Reputation += 1;
	PlayCartelSfx(TEXT("upgrade"));
	SaveSlot(State.ActiveSaveSlot, true);
	const FString Msg = FString::Printf(TEXT("Bought %s (-%s Clean)! Bigger wholesale cargo capacity unlocked."), *GetVehicleTierLabel(State.VehicleTier), *FormatMoney(Cost));
	LogActivity(Msg, ECartelToastTone::Success);
	PushToast(TEXT("Vehicle Acquired!"), Msg, ECartelToastTone::Success, 4.5);
	BumpRevision();
	return true;
}

bool UCartelGameSubsystem::BuyNextWeaponTier()
{
	if (State.WeaponTier >= 5)
	{
		PushToast(TEXT("Weapons Maxed"), TEXT("You already carry a top-tier Rifle (T5)!"), ECartelToastTone::Info, 2.5);
		return false;
	}
	const int32 Cost = GetNextWeaponTierCost();
	if (State.CashClean < Cost)
	{
		PushToast(TEXT("Need Clean Cash"), FString::Printf(TEXT("Next weapon (%s) costs %s Clean."), *GetWeaponTierLabel(State.WeaponTier + 1), *FormatMoney(Cost)), ECartelToastTone::Warning, 3.5);
		return false;
	}
	State.CashClean -= Cost;
	State.WeaponTier += 1;
	State.CombatStat += 4;
	PlayCartelSfx(TEXT("upgrade"));
	SaveSlot(State.ActiveSaveSlot, true);
	const FString Msg = FString::Printf(TEXT("Equipped %s (T%d, -%s Clean)! +4 Combat & stronger Turf War odds."), *GetWeaponTierLabel(State.WeaponTier), State.WeaponTier, *FormatMoney(Cost));
	LogActivity(Msg, ECartelToastTone::Success);
	PushToast(TEXT("Weapon Upgraded!"), Msg, ECartelToastTone::Success, 4.5);
	BumpRevision();
	return true;
}
