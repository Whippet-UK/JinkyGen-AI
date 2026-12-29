#include "C2CGameSubsystem.h"
#include "SC2CHudWidget.h"

#include "Camera/CameraActor.h"
#include "Dom/JsonObject.h"
#include "Dom/JsonValue.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "Engine/World.h"
#include "Framework/Application/SlateApplication.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"
#include "HAL/PlatformFileManager.h"
#include "HAL/PlatformTime.h"
#include "Kismet/GameplayStatics.h"
#include "Kismet/KismetSystemLibrary.h"
#include "Misc/DateTime.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "Serialization/JsonWriter.h"
#include "UObject/UObjectGlobals.h"
#include "Widgets/SWeakWidget.h"

namespace C2CPropPrefixes
{
	static const TCHAR* CashPallet = TEXT("SM_C2C_CashPallet");
	static const TCHAR* ProductCrate = TEXT("SM_C2C_ProductCrate");
	static const TCHAR* GrowRack = TEXT("SM_C2C_GrowRack");
	static const TCHAR* WeaponWall = TEXT("SM_C2C_WeaponWall");
	static const TCHAR* CargoVan = TEXT("SM_C2C_CargoVan");
	static const TCHAR* CrewPawn = TEXT("SM_C2C_CrewPawn");
}

void UC2CGameSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);
	InitCatalog();
	LoadOrCreateSave();

	PostLoadMapHandle = FCoreUObjectDelegates::PostLoadMapWithWorld.AddUObject(
		this, &UC2CGameSubsystem::HandlePostLoadMap);

	if (UWorld* World = GetWorld())
	{
		HandlePostLoadMap(World);
	}
}

void UC2CGameSubsystem::Deinitialize()
{
	if (PostLoadMapHandle.IsValid())
	{
		FCoreUObjectDelegates::PostLoadMapWithWorld.Remove(PostLoadMapHandle);
		PostLoadMapHandle.Reset();
	}

	if (GEngine && GEngine->GameViewport && HudOverlayWrapper.IsValid())
	{
		GEngine->GameViewport->RemoveViewportWidgetContent(HudOverlayWrapper.ToSharedRef());
	}
	HudOverlayWrapper.Reset();
	HudWidget.Reset();

	Super::Deinitialize();
}

void UC2CGameSubsystem::InitCatalog()
{
	Properties.Reset();
	Properties.Add({ TEXT("friends_couch"), 1, TEXT("Friend's Couch"), TEXT("/Game/Maps/L_Stage1_Couch"), 0, 0, 40, 1, 4.0, 0, 0.0, 0.2, 0.0, TEXT("Starter stash (+4/d hustle) & local runs") });
	Properties.Add({ TEXT("downtown_laundromat"), 2, TEXT("Downtown Laundromat"), TEXT("/Game/Maps/L_Tier2_Laundromat"), 0, 14000, 25, 2, 0.0, 2800, 0.12, 0.0, 1.1, TEXT("Launders $2,800/day & cools heat") });
	Properties.Add({ TEXT("suburban_grow_house"), 3, TEXT("Suburban Grow House"), TEXT("/Game/Maps/L_Tier3_GrowHouse"), 9500, 6000, 160, 3, 14.0, 0, 0.0, 1.6, 0.0, TEXT("Produces +14 stash/day") });
	Properties.Add({ TEXT("distribution_warehouse"), 4, TEXT("Distribution Warehouse"), TEXT("/Game/Maps/L_Tier4_Warehouse"), 28000, 24000, 420, 4, 24.0, 4500, 0.14, 2.2, 0.4, TEXT("Big stash (+24/d) & launders $4,500/d") });
	Properties.Add({ TEXT("fortified_hillside_mansion"), 5, TEXT("Fortified Hillside Mansion"), TEXT("/Game/Maps/L_Tier5_Mansion"), 60000, 95000, 850, 5, 10.0, 12000, 0.08, 0.6, 2.8, TEXT("Final HQ — launders $12,000/d & cools heat") });

	Routes.Reset();
	Routes.Add({ TEXT("local_street"), TEXT("Local Street (East Dock Ward)"), TEXT("LOCAL"), 18.0, 1, 1.35, false, false, 0 });
	Routes.Add({ TEXT("coastal_ferry_corridor"), TEXT("Boat Route (Saltmarsh Cove)"), TEXT("SEA"), 46.0, 2, 1.85, true, false, 15 });
	Routes.Add({ TEXT("emerald_air_corridor"), TEXT("Plane Route (Villa Veridian)"), TEXT("AIR"), 72.0, 3, 2.65, false, true, 45 });

	RecruitPool.Reset();
	RecruitPool.Add({ TEXT("recruit_marcus_koval"), TEXT("Marcus Koval"), TEXT("Gravel"), TEXT("friends_couch"), 190, 0, TEXT("Iron Lungs"), 5, 8, 3, 4, 8 });
	RecruitPool.Add({ TEXT("recruit_toby_spark"), TEXT("Toby Spark"), TEXT("Bunsen"), TEXT(""), 165, 1200, TEXT("Master Chemist"), 4, 2, 6, 8, 5 });
	RecruitPool.Add({ TEXT("recruit_dante_reyes"), TEXT("Dante Reyes"), TEXT("Wheels"), TEXT(""), 210, 1800, TEXT("Clean Getaway"), 7, 4, 5, 7, 7 });
	RecruitPool.Add({ TEXT("recruit_vera_lin"), TEXT("Vera Lin"), TEXT("Ledger"), TEXT(""), 260, 3200, TEXT("Shell Accountant"), 6, 2, 9, 8, 8 });

	Rivals.Reset();
	Rivals.Add({ TEXT("rival_vespera_cruz"), TEXT("Vespera Cruz"), TEXT("Iron Harbor Syndicate"), TEXT("local_street"), 30.0 });
	Rivals.Add({ TEXT("rival_soren_kane"), TEXT("Soren \"Brick\" Kane"), TEXT("Canal Rats"), TEXT("local_street"), 36.0 });
	Rivals.Add({ TEXT("rival_milo_vance"), TEXT("Milo \"Ledger\" Vance"), TEXT("Velvet Ledger Crew"), TEXT("coastal_ferry_corridor"), 46.0 });
	Rivals.Add({ TEXT("rival_nina_vale"), TEXT("Nina Vale"), TEXT("Glass Cloud Cartel"), TEXT("emerald_air_corridor"), 62.0 });
}

void UC2CGameSubsystem::CreateDefaultState()
{
	State = FC2CGameState();
	State.Day = 1;
	State.CashDirty = 3200;
	State.CashClean = 1500;
	State.Reputation = 5;
	State.Heat = 10.0;
	State.StashUnits = 18;
	State.ActivePropertyId = TEXT("friends_couch");
	State.OwnedPropertyIds = { TEXT("friends_couch") };
	State.OwnedWeapons = 1;
	State.bOwnsBoat = false;
	State.bOwnsPlane = false;
	State.Recruits.Add(RecruitPool[0]);
	State.DefeatedRivalIds.Reset();
	State.QueuedJobs.Reset();
	State.ActivityLog.Reset();
	State.bVictory = false;
	State.LastEvent = TEXT("Started at Friend's Couch. Open ? Help (F1) for the 60-second guide.");
	AddActivity(TEXT("New campaign started at Friend's Couch (T1). Press F1 or ? Help to learn the controls."), EC2CToastTone::Info);
}

FString UC2CGameSubsystem::GetSaveFilePath() const
{
	return FPaths::Combine(FPaths::ProjectSavedDir(), TEXT("C2C"), TEXT("save_state.json"));
}

void UC2CGameSubsystem::LoadOrCreateSave()
{
	const FString SavePath = GetSaveFilePath();
	FString RawJson;
	if (!FFileHelper::LoadFileToString(RawJson, *SavePath))
	{
		CreateDefaultState();
		SaveGameState();
		return;
	}

	TSharedPtr<FJsonObject> Root;
	TSharedRef<TJsonReader<>> Reader = TJsonReaderFactory<>::Create(RawJson);
	if (!FJsonSerializer::Deserialize(Reader, Root) || !Root.IsValid())
	{
		CreateDefaultState();
		AddActivity(FString::Printf(TEXT("Save unreadable at %s — started defaults without overwriting until you save."), *SavePath), EC2CToastTone::Warning);
		PushToast(TEXT("Save File Unreadable"), TEXT("Could not parse save_state.json. Started a fresh session in memory (use Dev -> Save to overwrite)."), EC2CToastTone::Warning, 8.0);
		return;
	}

	CreateDefaultState();
	State.ActivityLog.Reset();
	State.QueuedJobs.Reset();
	State.OwnedPropertyIds.Reset();
	State.Recruits.Reset();
	State.DefeatedRivalIds.Reset();

	double TmpNum = 0.0;
	if (Root->TryGetNumberField(TEXT("day"), TmpNum)) State.Day = FMath::Max(1, static_cast<int32>(TmpNum));
	if (Root->TryGetNumberField(TEXT("cash_dirty"), TmpNum)) State.CashDirty = FMath::Max(0, static_cast<int32>(TmpNum));
	if (Root->TryGetNumberField(TEXT("cash_clean"), TmpNum)) State.CashClean = FMath::Max(0, static_cast<int32>(TmpNum));
	if (Root->TryGetNumberField(TEXT("reputation"), TmpNum)) State.Reputation = FMath::Max(0, static_cast<int32>(TmpNum));
	if (Root->TryGetNumberField(TEXT("heat"), TmpNum)) State.Heat = FMath::Clamp(TmpNum, 0.0, 100.0);
	if (Root->TryGetNumberField(TEXT("stash_units"), TmpNum)) State.StashUnits = FMath::Max(0, static_cast<int32>(TmpNum));
	if (Root->TryGetNumberField(TEXT("owned_weapons"), TmpNum)) State.OwnedWeapons = FMath::Clamp(static_cast<int32>(TmpNum), 0, MaxWeapons);
	Root->TryGetBoolField(TEXT("owns_boat"), State.bOwnsBoat);
	Root->TryGetBoolField(TEXT("owns_plane"), State.bOwnsPlane);
	Root->TryGetBoolField(TEXT("victory"), State.bVictory);
	Root->TryGetStringField(TEXT("active_property_id"), State.ActivePropertyId);
	Root->TryGetStringField(TEXT("last_event"), State.LastEvent);

	const TArray<TSharedPtr<FJsonValue>>* OwnedArr = nullptr;
	if (Root->TryGetArrayField(TEXT("owned_property_ids"), OwnedArr))
	{
		for (const auto& Val : *OwnedArr)
		{
			State.OwnedPropertyIds.Add(Val->AsString());
		}
	}
	if (!State.OwnedPropertyIds.Contains(TEXT("friends_couch")))
	{
		State.OwnedPropertyIds.Insert(TEXT("friends_couch"), 0);
	}
	if (!FindProperty(State.ActivePropertyId))
	{
		State.ActivePropertyId = TEXT("friends_couch");
	}

	const TArray<TSharedPtr<FJsonValue>>* RecArr = nullptr;
	if (Root->TryGetArrayField(TEXT("recruits"), RecArr))
	{
		for (const auto& Val : *RecArr)
		{
			const TSharedPtr<FJsonObject> Obj = Val->AsObject();
			if (!Obj.IsValid()) continue;
			FC2CRecruitState R;
			Obj->TryGetStringField(TEXT("id"), R.Id);
			Obj->TryGetStringField(TEXT("display_name"), R.DisplayName);
			Obj->TryGetStringField(TEXT("alias"), R.Alias);
			Obj->TryGetStringField(TEXT("assigned_property_id"), R.AssignedPropertyId);
			double Wage = 190.0;
			if (Obj->TryGetNumberField(TEXT("daily_wage"), Wage)) R.DailyWage = static_cast<int32>(Wage);
			double Hire = 0.0;
			if (Obj->TryGetNumberField(TEXT("hire_cost"), Hire)) R.HireCost = static_cast<int32>(Hire);
			const TArray<TSharedPtr<FJsonValue>>* Perks = nullptr;
			if (Obj->TryGetArrayField(TEXT("perks"), Perks) && Perks->Num() > 0)
			{
				R.Perk = (*Perks)[0]->AsString();
			}
			const TSharedPtr<FJsonObject>* Stats = nullptr;
			if (Obj->TryGetObjectField(TEXT("stats"), Stats) && Stats && (*Stats).IsValid())
			{
				R.Stealth = static_cast<int32>((*Stats)->GetNumberField(TEXT("stealth")));
				R.Muscle = static_cast<int32>((*Stats)->GetNumberField(TEXT("muscle")));
				R.Negotiation = static_cast<int32>((*Stats)->GetNumberField(TEXT("negotiation")));
				R.Logistics = static_cast<int32>((*Stats)->GetNumberField(TEXT("logistics")));
				R.Loyalty = static_cast<int32>((*Stats)->GetNumberField(TEXT("loyalty")));
			}
			State.Recruits.Add(R);
		}
	}
	if (State.Recruits.Num() == 0 && RecruitPool.Num() > 0)
	{
		State.Recruits.Add(RecruitPool[0]);
	}

	const TArray<TSharedPtr<FJsonValue>>* RivArr = nullptr;
	if (Root->TryGetArrayField(TEXT("defeated_rival_ids"), RivArr))
	{
		for (const auto& Val : *RivArr)
		{
			State.DefeatedRivalIds.Add(Val->AsString());
		}
	}

	const TArray<TSharedPtr<FJsonValue>>* JobsArr = nullptr;
	if (Root->TryGetArrayField(TEXT("queued_jobs"), JobsArr))
	{
		for (const auto& Val : *JobsArr)
		{
			const TSharedPtr<FJsonObject> Obj = Val->AsObject();
			if (!Obj.IsValid()) continue;
			FC2CQueuedJob Job;
			Obj->TryGetStringField(TEXT("job_id"), Job.JobId);
			Obj->TryGetStringField(TEXT("kind"), Job.Kind);
			Obj->TryGetStringField(TEXT("target_id"), Job.TargetId);
			Obj->TryGetStringField(TEXT("label"), Job.Label);
			Job.Units = static_cast<int32>(Obj->GetNumberField(TEXT("units")));
			Job.EstimatedDirtyCash = static_cast<int32>(Obj->GetNumberField(TEXT("est_dirty_cash")));
			Job.EstimatedHeat = Obj->GetNumberField(TEXT("est_heat"));
			Job.EstimatedRep = static_cast<int32>(Obj->GetNumberField(TEXT("est_rep")));
			State.QueuedJobs.Add(Job);
		}
	}

	const TArray<TSharedPtr<FJsonValue>>* LogArr = nullptr;
	if (Root->TryGetArrayField(TEXT("activity_log"), LogArr))
	{
		for (const auto& Val : *LogArr)
		{
			const TSharedPtr<FJsonObject> Obj = Val->AsObject();
			if (!Obj.IsValid()) continue;
			FC2CActivityEntry Entry;
			Entry.Day = static_cast<int32>(Obj->GetNumberField(TEXT("day")));
			Obj->TryGetStringField(TEXT("time"), Entry.TimeLabel);
			Obj->TryGetStringField(TEXT("message"), Entry.Message);
			double ToneNum = 0.0;
			if (Obj->TryGetNumberField(TEXT("tone"), ToneNum))
			{
				Entry.Tone = static_cast<EC2CToastTone>(FMath::Clamp(static_cast<int32>(ToneNum), 0, 3));
			}
			State.ActivityLog.Add(Entry);
		}
	}

	AddActivity(
		FString::Printf(TEXT("Loaded save: Day %d | Dirty %s | Clean %s | Stash %d"), State.Day, *FormatMoney(State.CashDirty), *FormatMoney(State.CashClean), State.StashUnits),
		EC2CToastTone::Info);
	CheckVictory();
}

void UC2CGameSubsystem::SaveGameState()
{
	TSharedRef<FJsonObject> Root = MakeShared<FJsonObject>();
	Root->SetNumberField(TEXT("schema_version"), 2);
	Root->SetNumberField(TEXT("day"), State.Day);
	Root->SetNumberField(TEXT("cash_dirty"), State.CashDirty);
	Root->SetNumberField(TEXT("cash_clean"), State.CashClean);
	Root->SetNumberField(TEXT("reputation"), State.Reputation);
	Root->SetNumberField(TEXT("heat"), FMath::RoundToDouble(State.Heat * 100.0) / 100.0);
	Root->SetNumberField(TEXT("stash_units"), State.StashUnits);
	Root->SetStringField(TEXT("active_property_id"), State.ActivePropertyId);
	Root->SetNumberField(TEXT("owned_weapons"), State.OwnedWeapons);
	Root->SetBoolField(TEXT("owns_boat"), State.bOwnsBoat);
	Root->SetBoolField(TEXT("owns_plane"), State.bOwnsPlane);
	Root->SetBoolField(TEXT("victory"), State.bVictory);
	Root->SetStringField(TEXT("last_event"), State.LastEvent);

	TArray<TSharedPtr<FJsonValue>> OwnedArr;
	for (const FString& Id : State.OwnedPropertyIds) OwnedArr.Add(MakeShared<FJsonValueString>(Id));
	Root->SetArrayField(TEXT("owned_property_ids"), OwnedArr);

	TArray<TSharedPtr<FJsonValue>> RecArr;
	for (const FC2CRecruitState& R : State.Recruits)
	{
		TSharedRef<FJsonObject> Obj = MakeShared<FJsonObject>();
		Obj->SetStringField(TEXT("id"), R.Id);
		Obj->SetStringField(TEXT("display_name"), R.DisplayName);
		Obj->SetStringField(TEXT("alias"), R.Alias);
		Obj->SetStringField(TEXT("assigned_property_id"), R.AssignedPropertyId);
		Obj->SetNumberField(TEXT("daily_wage"), R.DailyWage);
		Obj->SetNumberField(TEXT("hire_cost"), R.HireCost);
		TArray<TSharedPtr<FJsonValue>> Perks;
		Perks.Add(MakeShared<FJsonValueString>(R.Perk));
		Obj->SetArrayField(TEXT("perks"), Perks);
		TSharedRef<FJsonObject> Stats = MakeShared<FJsonObject>();
		Stats->SetNumberField(TEXT("stealth"), R.Stealth);
		Stats->SetNumberField(TEXT("muscle"), R.Muscle);
		Stats->SetNumberField(TEXT("negotiation"), R.Negotiation);
		Stats->SetNumberField(TEXT("logistics"), R.Logistics);
		Stats->SetNumberField(TEXT("loyalty"), R.Loyalty);
		Obj->SetObjectField(TEXT("stats"), Stats);
		RecArr.Add(MakeShared<FJsonValueObject>(Obj));
	}
	Root->SetArrayField(TEXT("recruits"), RecArr);

	TArray<TSharedPtr<FJsonValue>> RivArr;
	for (const FString& Id : State.DefeatedRivalIds) RivArr.Add(MakeShared<FJsonValueString>(Id));
	Root->SetArrayField(TEXT("defeated_rival_ids"), RivArr);

	TArray<TSharedPtr<FJsonValue>> JobsArr;
	for (const FC2CQueuedJob& Job : State.QueuedJobs)
	{
		TSharedRef<FJsonObject> Obj = MakeShared<FJsonObject>();
		Obj->SetStringField(TEXT("job_id"), Job.JobId);
		Obj->SetStringField(TEXT("kind"), Job.Kind);
		Obj->SetStringField(TEXT("target_id"), Job.TargetId);
		Obj->SetStringField(TEXT("label"), Job.Label);
		Obj->SetNumberField(TEXT("units"), Job.Units);
		Obj->SetNumberField(TEXT("est_dirty_cash"), Job.EstimatedDirtyCash);
		Obj->SetNumberField(TEXT("est_heat"), Job.EstimatedHeat);
		Obj->SetNumberField(TEXT("est_rep"), Job.EstimatedRep);
		JobsArr.Add(MakeShared<FJsonValueObject>(Obj));
	}
	Root->SetArrayField(TEXT("queued_jobs"), JobsArr);

	TArray<TSharedPtr<FJsonValue>> LogArr;
	for (int32 i = 0; i < FMath::Min(State.ActivityLog.Num(), 24); ++i)
	{
		const FC2CActivityEntry& E = State.ActivityLog[i];
		TSharedRef<FJsonObject> Obj = MakeShared<FJsonObject>();
		Obj->SetNumberField(TEXT("day"), E.Day);
		Obj->SetStringField(TEXT("time"), E.TimeLabel);
		Obj->SetStringField(TEXT("message"), E.Message);
		Obj->SetNumberField(TEXT("tone"), static_cast<int32>(E.Tone));
		LogArr.Add(MakeShared<FJsonValueObject>(Obj));
	}
	Root->SetArrayField(TEXT("activity_log"), LogArr);

	FString OutputStr;
	TSharedRef<TJsonWriter<>> Writer = TJsonWriterFactory<>::Create(&OutputStr);
	FJsonSerializer::Serialize(Root, Writer);

	const FString SavePath = GetSaveFilePath();
	IPlatformFile& PF = FPlatformFileManager::Get().GetPlatformFile();
	PF.CreateDirectoryTree(*FPaths::GetPath(SavePath));
	FFileHelper::SaveStringToFile(OutputStr, *SavePath, FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
}

const FC2CPropertyDef& UC2CGameSubsystem::GetActiveProperty() const
{
	if (const FC2CPropertyDef* Found = FindProperty(State.ActivePropertyId))
	{
		return *Found;
	}
	return Properties[0];
}

const FC2CPropertyDef* UC2CGameSubsystem::FindProperty(const FString& PropertyId) const
{
	return Properties.FindByPredicate([&](const FC2CPropertyDef& P) { return P.PropertyId == PropertyId; });
}

const FC2CRouteDef* UC2CGameSubsystem::FindRoute(const FString& RouteId) const
{
	return Routes.FindByPredicate([&](const FC2CRouteDef& R) { return R.Id == RouteId; });
}

const FC2CRivalDef* UC2CGameSubsystem::FindRival(const FString& RivalId) const
{
	return Rivals.FindByPredicate([&](const FC2CRivalDef& R) { return R.Id == RivalId; });
}

bool UC2CGameSubsystem::IsPropertyOwned(const FString& PropertyId) const
{
	return State.OwnedPropertyIds.Contains(PropertyId);
}

bool UC2CGameSubsystem::IsRecruitHired(const FString& RecruitId) const
{
	return State.Recruits.ContainsByPredicate([&](const FC2CRecruitState& R) { return R.Id == RecruitId; });
}

bool UC2CGameSubsystem::IsRivalDefeated(const FString& RivalId) const
{
	return State.DefeatedRivalIds.Contains(RivalId);
}

int32 UC2CGameSubsystem::GetTotalStashCapacity() const
{
	int32 Total = 0;
	for (const FString& Id : State.OwnedPropertyIds)
	{
		if (const FC2CPropertyDef* P = FindProperty(Id))
		{
			Total += P->StashCapacity;
		}
	}
	return FMath::Max(40, Total);
}

int32 UC2CGameSubsystem::GetAssignedWages() const
{
	int32 Wages = 0;
	for (const FC2CRecruitState& R : State.Recruits)
	{
		if (!R.AssignedPropertyId.IsEmpty())
		{
			Wages += R.DailyWage;
		}
	}
	return Wages;
}

double UC2CGameSubsystem::GetPlayerTurfPower() const
{
	double CrewPower = 0.0;
	for (const FC2CRecruitState& R : State.Recruits)
	{
		CrewPower += R.Muscle * 4.5 + R.Stealth * 1.5 + R.Negotiation * 1.2;
	}
	return CrewPower + State.OwnedWeapons * 10.0 + State.Reputation * 0.6;
}

int32 UC2CGameSubsystem::GetHeatSegments() const
{
	return FMath::Clamp(static_cast<int32>(FMath::RoundToInt((State.Heat / 100.0) * 8.0)), 0, 8);
}

int32 UC2CGameSubsystem::CountQueuedUnitsForRoute(const FString& RouteId) const
{
	int32 Sum = 0;
	for (const FC2CQueuedJob& J : State.QueuedJobs)
	{
		if (J.Kind == TEXT("route") && J.TargetId == RouteId)
		{
			Sum += J.Units;
		}
	}
	return Sum;
}

FC2CDayForecast UC2CGameSubsystem::ComputeDayForecast() const
{
	FC2CDayForecast F;
	int32 TempDirty = State.CashDirty;

	for (const FC2CQueuedJob& J : State.QueuedJobs)
	{
		if (J.Kind == TEXT("route"))
		{
			F.PendingRouteUnits += J.Units;
			F.PendingRouteDirtyCash += J.EstimatedDirtyCash;
			F.PendingRouteHeat += J.EstimatedHeat;
			F.PendingRouteRep += J.EstimatedRep;
			TempDirty += J.EstimatedDirtyCash;
		}
	}

	double Produced = 0.0;
	double NetHeat = F.PendingRouteHeat;
	for (const FString& Id : State.OwnedPropertyIds)
	{
		const FC2CPropertyDef* P = FindProperty(Id);
		if (!P) continue;
		Produced += P->ProductionRatePerDay;
		NetHeat += P->HeatGenerationPerDay - P->HeatReductionPerDay;
		if (P->LaunderingRatePerDay > 0 && TempDirty > 0)
		{
			const int32 Take = FMath::Min(P->LaunderingRatePerDay, TempDirty);
			const int32 Fee = FMath::RoundToInt(static_cast<double>(Take) * P->LaunderingFeePct);
			TempDirty -= Take;
			F.LaunderedGross += Take;
			F.LaunderingFees += Fee;
		}
	}

	F.ProducedStash = FMath::RoundToInt(Produced);
	F.WagesPaid = GetAssignedWages();
	F.NetHeatDelta = NetHeat;
	F.ProjectedHeat = FMath::Clamp(State.Heat + NetHeat, 0.0, 100.0);
	F.bRaidRisk = F.ProjectedHeat >= 80.0;
	return F;
}

FString UC2CGameSubsystem::GetNextGoalText() const
{
	if (State.bVictory)
	{
		return TEXT("VICTORY! All 5 hubs owned & all 4 rivals defeated. Start a New Game inside ? Help anytime.");
	}
	if (!IsPropertyOwned(TEXT("downtown_laundromat")))
	{
		return TEXT("1) Routes -> Re-Up Stash / Queue Local Street  2) Click NEXT DAY  3) Market -> Street Exchange (30% fee) to clean cash -> Buy T2 Laundromat ($14k Clean).");
	}
	if (!State.bOwnsBoat)
	{
		return TEXT("Let your Laundromat clean Dirty Cash until $12,000 Clean Cash, then buy the Boat (Market) to unlock Sea routes.");
	}
	if (!IsPropertyOwned(TEXT("suburban_grow_house")))
	{
		return TEXT("Save $9,500 Dirty + $6,000 Clean Cash and buy T3 Suburban Grow House (+14 stash/day).");
	}
	if (!IsPropertyOwned(TEXT("distribution_warehouse")))
	{
		return TEXT("Run Sea routes and buy T4 Distribution Warehouse ($28,000 Dirty + $24,000 Clean).");
	}
	if (!State.bOwnsPlane)
	{
		return TEXT("Save $85,000 Clean Cash and buy the Plane (Market) to unlock Air routes.");
	}
	if (!IsPropertyOwned(TEXT("fortified_hillside_mansion")))
	{
		return TEXT("Save $60,000 Dirty + $95,000 Clean Cash to buy T5 Fortified Hillside Mansion.");
	}
	const int32 Left = Rivals.Num() - State.DefeatedRivalIds.Num();
	if (Left > 0)
	{
		return FString::Printf(TEXT("Hire crew & buy weapons (Market), then defeat the remaining %d rival syndicate(s) in Turf Wars."), Left);
	}
	return TEXT("Expand your empire and defend your turf.");
}

FString UC2CGameSubsystem::FormatMoney(int32 Value)
{
	const bool bNeg = Value < 0;
	FString Digits = FString::FromInt(FMath::Abs(Value));
	FString Out;
	int32 Count = 0;
	for (int32 i = Digits.Len() - 1; i >= 0; --i)
	{
		if (Count > 0 && Count % 3 == 0) Out = TEXT(",") + Out;
		Out = FString::Chr(Digits[i]) + Out;
		++Count;
	}
	return bNeg ? FString::Printf(TEXT("-$%s"), *Out) : FString::Printf(TEXT("$%s"), *Out);
}

void UC2CGameSubsystem::AddActivity(const FString& Message, EC2CToastTone Tone)
{
	FC2CActivityEntry Entry;
	Entry.Day = State.Day;
	Entry.TimeLabel = FDateTime::Now().ToString(TEXT("%H:%M:%S"));
	Entry.Message = Message;
	Entry.Tone = Tone;
	State.ActivityLog.Insert(Entry, 0);
	if (State.ActivityLog.Num() > 24)
	{
		State.ActivityLog.SetNum(24);
	}
}

void UC2CGameSubsystem::PushToast(const FString& Title, const FString& Message, EC2CToastTone Tone, double DurationSec)
{
	Toast.bVisible = true;
	Toast.Title = Title;
	Toast.Message = Message;
	Toast.Tone = Tone;
	Toast.ExpiresAtSeconds = FPlatformTime::Seconds() + DurationSec;
	State.LastEvent = Message;
}

void UC2CGameSubsystem::DismissToast()
{
	Toast.bVisible = false;
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::ClearActivityLog()
{
	State.ActivityLog.Reset();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::QueueRouteJob(const FString& RouteId, int32 Units)
{
	const FC2CRouteDef* Route = FindRoute(RouteId);
	if (!Route)
	{
		PushToast(TEXT("Route Error"), TEXT("Unknown route selected."), EC2CToastTone::Error);
		OnStateChanged.Broadcast();
		return;
	}
	if (Route->bRequiresBoat && !State.bOwnsBoat)
	{
		PushToast(TEXT("Boat Required"), TEXT("Buy a Boat inside Market ($12,000 Clean) to unlock this Sea route."), EC2CToastTone::Warning);
		AddActivity(FString::Printf(TEXT("Blocked: %s requires a Boat."), *Route->DisplayName), EC2CToastTone::Warning);
		OnStateChanged.Broadcast();
		return;
	}
	if (Route->bRequiresPlane && !State.bOwnsPlane)
	{
		PushToast(TEXT("Plane Required"), TEXT("Buy a Plane inside Market ($85,000 Clean) to unlock this Air route."), EC2CToastTone::Warning);
		AddActivity(FString::Printf(TEXT("Blocked: %s requires a Plane."), *Route->DisplayName), EC2CToastTone::Warning);
		OnStateChanged.Broadcast();
		return;
	}
	if (State.Reputation < Route->MinRep)
	{
		PushToast(TEXT("Need More Reputation"), FString::Printf(TEXT("%s requires Rep %d (you have %d)."), *Route->DisplayName, Route->MinRep, State.Reputation), EC2CToastTone::Warning);
		OnStateChanged.Broadcast();
		return;
	}
	const int32 Qty = FMath::Max(1, Units);
	if (State.StashUnits < Qty)
	{
		PushToast(TEXT("Not Enough Stash"), FString::Printf(TEXT("Need %d stash units (have %d available). Press Next Day or buy T3 Grow House."), Qty, State.StashUnits), EC2CToastTone::Warning);
		OnStateChanged.Broadcast();
		return;
	}

	const int32 EstDirty = FMath::RoundToInt(static_cast<double>(Qty) * 95.0 * Route->SellPriceMultiplier);
	const double EstHeat = FMath::RoundToDouble(Route->RiskRating * 0.14 * 100.0) / 100.0;
	const int32 EstRep = FMath::Max(1, Qty / 10);

	State.StashUnits -= Qty;

	FC2CQueuedJob Job;
	Job.JobId = FString::Printf(TEXT("job_%d_%d"), State.Day, NextJobSeq++);
	Job.Kind = TEXT("route");
	Job.TargetId = Route->Id;
	Job.Label = Route->DisplayName;
	Job.Units = Qty;
	Job.EstimatedDirtyCash = EstDirty;
	Job.EstimatedHeat = EstHeat;
	Job.EstimatedRep = EstRep;
	State.QueuedJobs.Add(Job);

	const FString Msg = FString::Printf(TEXT("QUEUED: %d units on %s — Est. +%s Dirty, +%.1f Heat. Click NEXT DAY to resolve."), Qty, *Route->RegionCode, *FormatMoney(EstDirty), EstHeat);
	PushToast(TEXT("Job Queued for Today"), Msg, EC2CToastTone::Success, 7.0);
	AddActivity(FString::Printf(TEXT("Queued %d units -> %s (est. +%s dirty, +%.1f heat)."), Qty, *Route->DisplayName, *FormatMoney(EstDirty), EstHeat), EC2CToastTone::Success);
	ApplySlotVisibilityInWorld();
	SaveGameState();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::CancelQueuedJob(const FString& JobId)
{
	const int32 Idx = State.QueuedJobs.IndexOfByPredicate([&](const FC2CQueuedJob& J) { return J.JobId == JobId; });
	if (Idx == INDEX_NONE) return;

	const FC2CQueuedJob Removed = State.QueuedJobs[Idx];
	State.QueuedJobs.RemoveAt(Idx);
	State.StashUnits += Removed.Units;

	const FString Msg = FString::Printf(TEXT("Cancelled %s (%d units returned to stash)."), *Removed.Label, Removed.Units);
	PushToast(TEXT("Job Cancelled"), Msg, EC2CToastTone::Info);
	AddActivity(Msg, EC2CToastTone::Info);
	ApplySlotVisibilityInWorld();
	SaveGameState();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::AdvanceDay()
{
	const int32 JobCount = State.QueuedJobs.Num();
	int32 RouteDirtyEarned = 0;
	int32 RouteRepEarned = 0;
	double RouteHeatAdded = 0.0;

	for (const FC2CQueuedJob& Job : State.QueuedJobs)
	{
		if (Job.Kind == TEXT("route"))
		{
			State.CashDirty += Job.EstimatedDirtyCash;
			State.Heat = FMath::Clamp(State.Heat + Job.EstimatedHeat, 0.0, 100.0);
			State.Reputation += Job.EstimatedRep;
			RouteDirtyEarned += Job.EstimatedDirtyCash;
			RouteHeatAdded += Job.EstimatedHeat;
			RouteRepEarned += Job.EstimatedRep;
		}
	}
	State.QueuedJobs.Reset();

	State.Day += 1;

	double Produced = 0.0;
	double NetHeatDelta = 0.0;
	int32 LaunderedGross = 0;
	int32 LaunderingFees = 0;
	for (const FString& Id : State.OwnedPropertyIds)
	{
		const FC2CPropertyDef* P = FindProperty(Id);
		if (!P) continue;
		Produced += P->ProductionRatePerDay;
		NetHeatDelta += P->HeatGenerationPerDay - P->HeatReductionPerDay;
		if (P->LaunderingRatePerDay > 0 && State.CashDirty > 0)
		{
			const int32 Take = FMath::Min(P->LaunderingRatePerDay, State.CashDirty);
			const int32 Fee = FMath::RoundToInt(static_cast<double>(Take) * P->LaunderingFeePct);
			State.CashDirty -= Take;
			State.CashClean += FMath::Max(0, Take - Fee);
			LaunderedGross += Take;
			LaunderingFees += Fee;
		}
	}

	const int32 Wages = GetAssignedWages();
	if (Wages <= State.CashClean)
	{
		State.CashClean -= Wages;
	}
	else
	{
		const int32 Rem = Wages - State.CashClean;
		State.CashClean = 0;
		State.CashDirty = FMath::Max(0, State.CashDirty - Rem);
	}

	const int32 ProducedInt = static_cast<int32>(FMath::RoundToInt(Produced));
	State.StashUnits = FMath::Min(GetTotalStashCapacity(), State.StashUnits + ProducedInt);
	State.Heat = FMath::Clamp(State.Heat + NetHeatDelta, 0.0, 100.0);

	FString Summary = FString::Printf(
		TEXT("Day %d resolved: %d job(s) (+%s dirty), +%d stash, laundered %s (-%s fee), wages %s, heat %.0f%%."),
		State.Day,
		JobCount,
		*FormatMoney(RouteDirtyEarned),
		ProducedInt,
		*FormatMoney(LaunderedGross),
		*FormatMoney(LaunderingFees),
		*FormatMoney(Wages),
		State.Heat);

	EC2CToastTone Tone = (JobCount > 0 || LaunderedGross > 0) ? EC2CToastTone::Success : EC2CToastTone::Info;
	if (State.Heat >= 80.0)
	{
		const int32 Seized = FMath::RoundToInt(State.CashDirty * 0.15);
		State.CashDirty = FMath::Max(0, State.CashDirty - Seized);
		State.Heat = FMath::Max(25.0, State.Heat - 20.0);
		Summary += FString::Printf(TEXT(" POLICE RAID! Lost %s Dirty Cash; heat cooled to %.0f%%."), *FormatMoney(Seized), State.Heat);
		Tone = EC2CToastTone::Error;
	}

	PushToast(FString::Printf(TEXT("Day %d Complete"), State.Day), Summary, Tone, 8.0);
	AddActivity(Summary, Tone);
	if (RouteRepEarned > 0)
	{
		AddActivity(FString::Printf(TEXT("Earned +%d reputation (+%.1f heat) from queued routes."), RouteRepEarned, RouteHeatAdded), EC2CToastTone::Info);
	}

	ApplySlotVisibilityInWorld();
	SaveGameState();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::BuyOrSwitchProperty(const FString& PropertyId)
{
	const FC2CPropertyDef* Prop = FindProperty(PropertyId);
	if (!Prop) return;

	if (IsPropertyOwned(PropertyId))
	{
		State.ActivePropertyId = PropertyId;
		const FString Msg = FString::Printf(TEXT("Traveling to %s (T%d)..."), *Prop->DisplayName, Prop->Tier);
		PushToast(TEXT("Switched Active Hub"), Msg, EC2CToastTone::Info);
		AddActivity(Msg, EC2CToastTone::Info);
		SaveGameState();
		OnStateChanged.Broadcast();
		OpenMapForProperty(*Prop);
		return;
	}

	if (State.CashDirty < Prop->DirtyCost || State.CashClean < Prop->CleanCost)
	{
		const FString Msg = FString::Printf(
			TEXT("Need %s Dirty + %s Clean for %s (have %s Dirty + %s Clean)."),
			*FormatMoney(Prop->DirtyCost),
			*FormatMoney(Prop->CleanCost),
			*Prop->DisplayName,
			*FormatMoney(State.CashDirty),
			*FormatMoney(State.CashClean));
		PushToast(TEXT("Not Enough Cash"), Msg, EC2CToastTone::Warning);
		AddActivity(Msg, EC2CToastTone::Warning);
		OnStateChanged.Broadcast();
		return;
	}

	State.CashDirty -= Prop->DirtyCost;
	State.CashClean -= Prop->CleanCost;
	State.OwnedPropertyIds.Add(PropertyId);
	State.ActivePropertyId = PropertyId;
	State.Reputation += Prop->Tier * 4;
	CheckVictory();

	const FString Msg = FString::Printf(
		TEXT("Purchased %s (T%d)! Traveling to new hub...%s"),
		*Prop->DisplayName,
		Prop->Tier,
		State.bVictory ? TEXT(" VICTORY!") : TEXT(""));
	PushToast(State.bVictory ? TEXT("VICTORY!") : TEXT("New Hub Unlocked!"), Msg, EC2CToastTone::Success, 8.0);
	AddActivity(Msg, EC2CToastTone::Success);
	SaveGameState();
	OnStateChanged.Broadcast();
	OpenMapForProperty(*Prop);
}

void UC2CGameSubsystem::HireRecruit(const FString& RecruitId)
{
	if (IsRecruitHired(RecruitId)) return;
	const FC2CRecruitState* Candidate = RecruitPool.FindByPredicate([&](const FC2CRecruitState& R) { return R.Id == RecruitId; });
	if (!Candidate) return;

	if (State.CashClean < Candidate->HireCost)
	{
		PushToast(
			TEXT("Not Enough Clean Cash"),
			FString::Printf(TEXT("Need %s Clean Cash to hire %s."), *FormatMoney(Candidate->HireCost), *Candidate->DisplayName),
			EC2CToastTone::Warning);
		OnStateChanged.Broadcast();
		return;
	}

	State.CashClean -= Candidate->HireCost;
	FC2CRecruitState NewCrew = *Candidate;
	NewCrew.AssignedPropertyId = State.ActivePropertyId;
	State.Recruits.Add(NewCrew);

	const FString Msg = FString::Printf(TEXT("Hired %s (\"%s\") for %s Clean — assigned to %s."), *NewCrew.DisplayName, *NewCrew.Alias, *FormatMoney(NewCrew.HireCost), *GetActiveProperty().DisplayName);
	PushToast(TEXT("Crew Hired"), Msg, EC2CToastTone::Success);
	AddActivity(Msg, EC2CToastTone::Success);
	ApplySlotVisibilityInWorld();
	SaveGameState();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::CycleRecruitAssignment(const FString& RecruitId)
{
	FC2CRecruitState* Rec = State.Recruits.FindByPredicate([&](const FC2CRecruitState& R) { return R.Id == RecruitId; });
	if (!Rec || State.OwnedPropertyIds.Num() == 0) return;

	const int32 CurIdx = State.OwnedPropertyIds.IndexOfByKey(Rec->AssignedPropertyId);
	const int32 NextIdx = (CurIdx + 1) % State.OwnedPropertyIds.Num();
	Rec->AssignedPropertyId = State.OwnedPropertyIds[NextIdx];
	const FC2CPropertyDef* Prop = FindProperty(Rec->AssignedPropertyId);
	const FString PropName = Prop ? Prop->DisplayName : Rec->AssignedPropertyId;

	const FString Msg = FString::Printf(TEXT("Assigned %s -> %s."), *Rec->DisplayName, *PropName);
	PushToast(TEXT("Crew Reassigned"), Msg, EC2CToastTone::Info);
	AddActivity(Msg, EC2CToastTone::Info);
	ApplySlotVisibilityInWorld();
	SaveGameState();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::BuyVehicle(const FString& Kind)
{
	const bool bIsBoat = Kind.Equals(TEXT("boat"), ESearchCase::IgnoreCase);
	const bool bIsPlane = Kind.Equals(TEXT("plane"), ESearchCase::IgnoreCase);
	if (!bIsBoat && !bIsPlane) return;

	if ((bIsBoat && State.bOwnsBoat) || (bIsPlane && State.bOwnsPlane))
	{
		PushToast(TEXT("Already Owned"), bIsBoat ? TEXT("You already own the smuggling Boat.") : TEXT("You already own the smuggling Plane."), EC2CToastTone::Info);
		OnStateChanged.Broadcast();
		return;
	}

	const int32 Cost = bIsBoat ? BoatCostClean : PlaneCostClean;
	if (State.CashClean < Cost)
	{
		PushToast(TEXT("Need More Clean Cash"), FString::Printf(TEXT("Need %s Clean Cash for the %s."), *FormatMoney(Cost), bIsBoat ? TEXT("Boat") : TEXT("Plane")), EC2CToastTone::Warning);
		OnStateChanged.Broadcast();
		return;
	}

	State.CashClean -= Cost;
	if (bIsBoat)
	{
		State.bOwnsBoat = true;
		State.Reputation += 6;
	}
	else
	{
		State.bOwnsPlane = true;
		State.Reputation += 14;
	}

	const FString Msg = bIsBoat
		? TEXT("Purchased Boat (-$12,000 Clean)! Sea routes unlocked.")
		: TEXT("Purchased Plane (-$85,000 Clean)! Air routes unlocked.");
	PushToast(TEXT("Vehicle Purchased"), Msg, EC2CToastTone::Success);
	AddActivity(Msg, EC2CToastTone::Success);
	SaveGameState();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::BuyWeapon()
{
	if (State.OwnedWeapons >= MaxWeapons)
	{
		PushToast(TEXT("Weapon Rack Full"), TEXT("You already carry 10/10 weapon crates."), EC2CToastTone::Info);
		OnStateChanged.Broadcast();
		return;
	}
	if (State.CashDirty < WeaponCostDirty)
	{
		PushToast(TEXT("Need More Dirty Cash"), FString::Printf(TEXT("Need %s Dirty Cash for a weapon crate."), *FormatMoney(WeaponCostDirty)), EC2CToastTone::Warning);
		OnStateChanged.Broadcast();
		return;
	}
	State.CashDirty -= WeaponCostDirty;
	State.OwnedWeapons += 1;
	State.Heat = FMath::Clamp(State.Heat + 2.5, 0.0, 100.0);

	const FString Msg = FString::Printf(TEXT("Stocked weapon crate #%d (+10 Turf Power, +2.5 heat)."), State.OwnedWeapons);
	PushToast(TEXT("Weapons Stocked"), Msg, EC2CToastTone::Success);
	AddActivity(Msg, EC2CToastTone::Success);
	ApplySlotVisibilityInWorld();
	SaveGameState();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::ResolveTurfWar(const FString& RivalId)
{
	const FC2CRivalDef* Rival = FindRival(RivalId);
	if (!Rival || IsRivalDefeated(RivalId)) return;

	const double Power = GetPlayerTurfPower();
	if (Power >= Rival->BasePower)
	{
		const int32 Payout = FMath::RoundToInt(Rival->BasePower * 160.0);
		State.CashDirty += Payout;
		State.Reputation += 12;
		State.Heat = FMath::Clamp(State.Heat + 12.0, 0.0, 100.0);
		State.DefeatedRivalIds.Add(RivalId);
		CheckVictory();

		const FString Msg = FString::Printf(TEXT("WON turf war vs %s! +%s Dirty Cash, +12 Rep.%s"), *Rival->SyndicateName, *FormatMoney(Payout), State.bVictory ? TEXT(" VICTORY!") : TEXT(""));
		PushToast(State.bVictory ? TEXT("VICTORY!") : TEXT("Turf Captured!"), Msg, EC2CToastTone::Success, 8.0);
		AddActivity(Msg, EC2CToastTone::Success);
	}
	else
	{
		const int32 Fine = FMath::RoundToInt(State.CashDirty * 0.12);
		State.CashDirty = FMath::Max(0, State.CashDirty - Fine);
		State.Heat = FMath::Clamp(State.Heat + 16.0, 0.0, 100.0);

		const FString Msg = FString::Printf(TEXT("Repelled by %s (Your Power %.0f vs %.0f). Lost %s Dirty Cash."), *Rival->SyndicateName, Power, Rival->BasePower, *FormatMoney(Fine));
		PushToast(TEXT("Turf War Lost"), Msg, EC2CToastTone::Error, 7.0);
		AddActivity(Msg, EC2CToastTone::Error);
	}

	SaveGameState();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::StartNewGame()
{
	CreateDefaultState();
	PushToast(TEXT("New Game Started"), TEXT("Reset to Day 1 at Friend's Couch ($3,200 Dirty, $1,500 Clean, 18 Stash)."), EC2CToastTone::Info);
	SaveGameState();
	ApplySlotVisibilityInWorld();
	OnStateChanged.Broadcast();
	OpenMapForProperty(Properties[0]);
}

void UC2CGameSubsystem::BuyStashSupply(int32 Units, int32 CostDirty)
{
	const int32 Cap = GetTotalStashCapacity();
	const int32 Space = Cap - State.StashUnits;
	if (Space <= 0)
	{
		PushToast(TEXT("Stash Full"), FString::Printf(TEXT("Your stash is full (%d/%d). Queue routes or buy a bigger hub."), State.StashUnits, Cap), EC2CToastTone::Info);
		OnStateChanged.Broadcast();
		return;
	}
	if (State.CashDirty < CostDirty)
	{
		PushToast(TEXT("Need More Dirty Cash"), FString::Printf(TEXT("Need %s Dirty Cash to re-up +%d stash."), *FormatMoney(CostDirty), Units), EC2CToastTone::Warning);
		OnStateChanged.Broadcast();
		return;
	}
	const int32 Added = FMath::Min(Units, Space);
	State.CashDirty -= CostDirty;
	State.StashUnits += Added;
	State.Heat = FMath::Clamp(State.Heat + 1.0, 0.0, 100.0);

	const FString Msg = FString::Printf(TEXT("Re-upped +%d stash for %s Dirty (%d/%d stored, +1.0 heat)."), Added, *FormatMoney(CostDirty), State.StashUnits, Cap);
	PushToast(TEXT("Stash Restocked"), Msg, EC2CToastTone::Success);
	AddActivity(Msg, EC2CToastTone::Success);
	ApplySlotVisibilityInWorld();
	SaveGameState();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::StreetLaunderCash(int32 DirtyAmount)
{
	if (DirtyAmount <= 0 || State.CashDirty < DirtyAmount)
	{
		PushToast(TEXT("Need More Dirty Cash"), FString::Printf(TEXT("Need %s Dirty Cash to wash via Street Exchange."), *FormatMoney(DirtyAmount)), EC2CToastTone::Warning);
		OnStateChanged.Broadcast();
		return;
	}
	const int32 Fee = static_cast<int32>(FMath::RoundToInt(static_cast<double>(DirtyAmount) * StreetExchangeFeePct));
	const int32 CleanOut = FMath::Max(0, DirtyAmount - Fee);
	State.CashDirty -= DirtyAmount;
	State.CashClean += CleanOut;
	State.Heat = FMath::Clamp(State.Heat + 2.0, 0.0, 100.0);

	const FString Msg = FString::Printf(TEXT("Street Exchange: washed %s Dirty -> +%s Clean (-%s fee, +2.0 heat)."), *FormatMoney(DirtyAmount), *FormatMoney(CleanOut), *FormatMoney(Fee));
	PushToast(TEXT("Cash Cleaned"), Msg, EC2CToastTone::Success);
	AddActivity(Msg, EC2CToastTone::Success);
	ApplySlotVisibilityInWorld();
	SaveGameState();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::DevAddCash(int32 DirtyDelta, int32 CleanDelta)
{
	State.CashDirty = FMath::Max(0, State.CashDirty + DirtyDelta);
	State.CashClean = FMath::Max(0, State.CashClean + CleanDelta);
	const FString Msg = FString::Printf(TEXT("[DEV] Adjusted cash (Dirty %s, Clean %s)."), *FormatMoney(State.CashDirty), *FormatMoney(State.CashClean));
	PushToast(TEXT("DEV: Cash Updated"), Msg, EC2CToastTone::Info, 3.5);
	AddActivity(Msg, EC2CToastTone::Info);
	ApplySlotVisibilityInWorld();
	SaveGameState();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::DevAddStashAndRep(int32 StashDelta, int32 RepDelta)
{
	State.StashUnits = FMath::Clamp(State.StashUnits + StashDelta, 0, GetTotalStashCapacity());
	State.Reputation = FMath::Max(0, State.Reputation + RepDelta);
	const FString Msg = FString::Printf(TEXT("[DEV] Stash -> %d/%d | Rep -> %d."), State.StashUnits, GetTotalStashCapacity(), State.Reputation);
	PushToast(TEXT("DEV: Stash / Rep"), Msg, EC2CToastTone::Info, 3.5);
	AddActivity(Msg, EC2CToastTone::Info);
	ApplySlotVisibilityInWorld();
	SaveGameState();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::DevSetHeat(double NewHeat)
{
	State.Heat = FMath::Clamp(NewHeat, 0.0, 100.0);
	const FString Msg = FString::Printf(TEXT("[DEV] Heat set to %.0f%%."), State.Heat);
	PushToast(TEXT("DEV: Heat Set"), Msg, EC2CToastTone::Warning, 3.5);
	AddActivity(Msg, EC2CToastTone::Warning);
	SaveGameState();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::DevUnlockVehicles()
{
	State.bOwnsBoat = true;
	State.bOwnsPlane = true;
	const FString Msg = TEXT("[DEV] Unlocked Boat & Plane (Sea + Air routes ready).");
	PushToast(TEXT("DEV: Vehicles Unlocked"), Msg, EC2CToastTone::Success, 4.0);
	AddActivity(Msg, EC2CToastTone::Success);
	SaveGameState();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::DevUnlockAllHubs()
{
	for (const FC2CPropertyDef& P : Properties)
	{
		if (!State.OwnedPropertyIds.Contains(P.PropertyId))
		{
			State.OwnedPropertyIds.Add(P.PropertyId);
		}
	}
	CheckVictory();
	const FString Msg = TEXT("[DEV] Unlocked all 5 hubs (T1-T5). Open Tiers to teleport between maps.");
	PushToast(TEXT("DEV: All Hubs Unlocked"), Msg, EC2CToastTone::Success, 4.0);
	AddActivity(Msg, EC2CToastTone::Success);
	ApplySlotVisibilityInWorld();
	SaveGameState();
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::SaveNow(bool bShowToast)
{
	SaveGameState();
	if (bShowToast)
	{
		const FString FullPath = GetSaveFilePath();
		PushToast(TEXT("Game Saved"), FString::Printf(TEXT("Saved Day %d | Dirty %s | Clean %s to %s"), State.Day, *FormatMoney(State.CashDirty), *FormatMoney(State.CashClean), *FullPath), EC2CToastTone::Success, 5.0);
		AddActivity(FString::Printf(TEXT("Saved Day %d to %s"), State.Day, *FullPath), EC2CToastTone::Success);
		OnStateChanged.Broadcast();
	}
}

void UC2CGameSubsystem::LoadFromDisk(bool bShowToast)
{
	const FString SavePath = GetSaveFilePath();
	FString RawJson;
	if (!FFileHelper::LoadFileToString(RawJson, *SavePath))
	{
		if (bShowToast)
		{
			PushToast(TEXT("No Save Found"), FString::Printf(TEXT("No save file at %s yet. Click Save Now first."), *SavePath), EC2CToastTone::Warning, 5.0);
			OnStateChanged.Broadcast();
		}
		return;
	}
	LoadOrCreateSave();
	ApplySlotVisibilityInWorld();
	if (bShowToast)
	{
		PushToast(TEXT("Save Loaded"), FString::Printf(TEXT("Loaded Day %d | Dirty %s | Clean %s"), State.Day, *FormatMoney(State.CashDirty), *FormatMoney(State.CashClean)), EC2CToastTone::Success, 5.0);
	}
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::CheckVictory()
{
	const bool bOwnsMansion = IsPropertyOwned(TEXT("fortified_hillside_mansion"));
	const bool bAllDefeated = State.DefeatedRivalIds.Num() >= Rivals.Num();
	State.bVictory = bOwnsMansion && bAllDefeated;
}

void UC2CGameSubsystem::OpenMapForProperty(const FC2CPropertyDef& Prop)
{
	UWorld* World = GetWorld();
	if (!World) return;
	const FString CurrentMap = UGameplayStatics::GetCurrentLevelName(World, true);
	const FString TargetShort = FPaths::GetBaseFilename(Prop.MapName);
	if (!CurrentMap.Equals(TargetShort, ESearchCase::IgnoreCase))
	{
		UGameplayStatics::OpenLevel(World, FName(*Prop.MapName));
	}
}

void UC2CGameSubsystem::FocusDioramaCamera()
{
	UWorld* World = GetWorld();
	if (!World) return;
	APlayerController* PC = World->GetFirstPlayerController();
	if (!PC) return;

	TArray<AActor*> Cams;
	UGameplayStatics::GetAllActorsOfClass(World, ACameraActor::StaticClass(), Cams);
	AActor* HeroCam = nullptr;
	for (AActor* Cam : Cams)
	{
		if (Cam && Cam->GetName().Contains(TEXT("C2C")))
		{
			HeroCam = Cam;
			break;
		}
	}
	if (!HeroCam && Cams.Num() > 0) HeroCam = Cams[0];
	if (!HeroCam) return;

	if (APawn* Pawn = PC->GetPawn())
	{
		Pawn->SetActorLocationAndRotation(HeroCam->GetActorLocation(), HeroCam->GetActorRotation(), false, nullptr, ETeleportType::TeleportPhysics);
	}
	PC->SetControlRotation(HeroCam->GetActorRotation());
	PushToast(TEXT("Camera Focused"), TEXT("Snapped view back to diorama hero camera (hold Right-Click + WASD to move)."), EC2CToastTone::Info, 3.0);
	OnStateChanged.Broadcast();
}

void UC2CGameSubsystem::ApplySlotVisibilityInWorld()
{
	UWorld* World = GetWorld();
	if (!World) return;

	const FC2CPropertyDef& Active = GetActiveProperty();
	int32 AssignedCount = 0;
	for (const FC2CRecruitState& R : State.Recruits)
	{
		if (R.AssignedPropertyId == Active.PropertyId) ++AssignedCount;
	}

	const bool bIsOwnedHere = IsPropertyOwned(Active.PropertyId);
	const bool bIsLaunderingHub = Active.LaunderingRatePerDay > 0;
	const bool bIsOwnedHouse = bIsOwnedHere && (Active.PropertyId == TEXT("suburban_grow_house") || Active.PropertyId == TEXT("fortified_hillside_mansion"));
	// Cash stacks appear ONLY in owned laundering hubs and owned houses (never on unrelated maps).
	const bool bShowCash = bIsOwnedHere && (bIsLaunderingHub || bIsOwnedHouse) && State.CashDirty >= 1000;
	const bool bShowCrate = bIsOwnedHere && State.StashUnits >= 5;
	const bool bShowGrow = bIsOwnedHere && Active.ProductionRatePerDay > 0.0;
	const bool bShowWeapon = bIsOwnedHere && State.OwnedWeapons >= 1;
	const bool bShowVehicle = bIsOwnedHere && Active.Tier >= 1;
	const bool bShowCrew = bIsOwnedHere && AssignedCount >= 1;

	const double CashScale = 0.85 + FMath::Clamp(static_cast<double>(State.CashDirty) / 100000.0, 0.0, 1.0) * 0.33;
	const double StashScale = 0.85 + FMath::Clamp(static_cast<double>(State.StashUnits) / 400.0, 0.0, 1.0) * 0.33;

	int32 MatchedCash = 0, MatchedCrate = 0, MatchedGrow = 0, MatchedWeapon = 0, MatchedVehicle = 0, MatchedCrew = 0;

	TArray<AActor*> Actors;
	UGameplayStatics::GetAllActorsOfClass(World, AActor::StaticClass(), Actors);
	for (AActor* Actor : Actors)
	{
		if (!Actor) continue;
		FString MatchKey = Actor->GetName();
#if WITH_EDITOR
		const FString Label = Actor->GetActorLabel();
		if (!Label.IsEmpty())
		{
			MatchKey = Label;
		}
#endif
		auto MatchesPrefix = [&](const TCHAR* Prefix) -> bool {
			return MatchKey.StartsWith(Prefix) || Actor->ActorHasTag(FName(Prefix));
		};

		if (MatchesPrefix(C2CPropPrefixes::CashPallet))
		{
			Actor->SetActorHiddenInGame(!bShowCash);
			if (bShowCash) Actor->SetActorScale3D(FVector(CashScale));
			++MatchedCash;
		}
		else if (MatchesPrefix(C2CPropPrefixes::ProductCrate))
		{
			Actor->SetActorHiddenInGame(!bShowCrate);
			if (bShowCrate) Actor->SetActorScale3D(FVector(StashScale));
			++MatchedCrate;
		}
		else if (MatchesPrefix(C2CPropPrefixes::GrowRack))
		{
			Actor->SetActorHiddenInGame(!bShowGrow);
			++MatchedGrow;
		}
		else if (MatchesPrefix(C2CPropPrefixes::WeaponWall))
		{
			Actor->SetActorHiddenInGame(!bShowWeapon);
			++MatchedWeapon;
		}
		else if (MatchesPrefix(C2CPropPrefixes::CargoVan))
		{
			Actor->SetActorHiddenInGame(!bShowVehicle);
			++MatchedVehicle;
		}
		else if (MatchesPrefix(C2CPropPrefixes::CrewPawn))
		{
			Actor->SetActorHiddenInGame(!bShowCrew);
			++MatchedCrew;
		}
	}

	LastPropDebugSummary = FString::Printf(
		TEXT("Map: %s | CashPallet=%d (%s) | Crate=%d (%s) | Grow=%d | Weapon=%d | Van=%d | Crew=%d"),
		*Active.DisplayName,
		MatchedCash, bShowCash ? TEXT("SHOWN") : TEXT("HIDDEN"),
		MatchedCrate, bShowCrate ? TEXT("SHOWN") : TEXT("HIDDEN"),
		MatchedGrow, MatchedWeapon, MatchedVehicle, MatchedCrew);
}

void UC2CGameSubsystem::ApplyCursorModeForWorld(UWorld* World)
{
	if (!World) return;
	if (APlayerController* PC = World->GetFirstPlayerController())
	{
		PC->bShowMouseCursor = true;
		PC->bEnableClickEvents = true;
		PC->bEnableMouseOverEvents = true;
		FInputModeGameAndUI Mode;
		Mode.SetHideCursorDuringCapture(false);
		Mode.SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
		PC->SetInputMode(Mode);
	}
}

void UC2CGameSubsystem::EnsureHudAttached()
{
	if (!FSlateApplication::IsInitialized() || !GEngine || !GEngine->GameViewport) return;

	if (!HudWidget.IsValid())
	{
		HudWidget = SNew(SC2CHudWidget).Subsystem(this);
		HudOverlayWrapper = SNew(SWeakWidget).PossiblyNullContent(HudWidget.ToSharedRef());
		GEngine->GameViewport->AddViewportWidgetContent(HudOverlayWrapper.ToSharedRef(), 20);
	}
	else
	{
		HudWidget->RefreshAll();
	}
}

void UC2CGameSubsystem::HandlePostLoadMap(UWorld* LoadedWorld)
{
	if (!LoadedWorld || !LoadedWorld->IsGameWorld()) return;

	ApplyCursorModeForWorld(LoadedWorld);
	EnsureHudAttached();
	ApplySlotVisibilityInWorld();
}

void UC2CGameSubsystem::QuitStandaloneGame()
{
	SaveGameState();
	if (UWorld* World = GetWorld())
	{
		UKismetSystemLibrary::QuitGame(World, World->GetFirstPlayerController(), EQuitPreference::Quit, false);
	}
}
