#pragma once

#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "C2CTypes.h"
#include "C2CGameSubsystem.generated.h"

class SC2CHudWidget;
class SWidget;

DECLARE_MULTICAST_DELEGATE(FC2CSimpleEvent);

UCLASS()
class __C2C_API__ UC2CGameSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()

public:
	virtual void Initialize(FSubsystemCollectionBase& Collection) override;
	virtual void Deinitialize() override;

	FC2CSimpleEvent OnStateChanged;
	FC2CSimpleEvent OnToggleHelpRequested;
	FC2CSimpleEvent OnToggleDevRequested;
	FC2CSimpleEvent OnCloseDrawerRequested;

	// Static game catalog
	const TArray<FC2CPropertyDef>& GetProperties() const { return Properties; }
	const TArray<FC2CRouteDef>& GetRoutes() const { return Routes; }
	const TArray<FC2CRecruitState>& GetRecruitPool() const { return RecruitPool; }
	const TArray<FC2CRivalDef>& GetRivals() const { return Rivals; }

	// State inspection
	const FC2CGameState& GetState() const { return State; }
	const FC2CToastState& GetToast() const { return Toast; }
	const FC2CPropertyDef& GetActiveProperty() const;
	const FC2CPropertyDef* FindProperty(const FString& PropertyId) const;
	const FC2CRouteDef* FindRoute(const FString& RouteId) const;
	const FC2CRivalDef* FindRival(const FString& RivalId) const;

	bool IsPropertyOwned(const FString& PropertyId) const;
	bool IsRecruitHired(const FString& RecruitId) const;
	bool IsRivalDefeated(const FString& RivalId) const;
	int32 GetTotalStashCapacity() const;
	int32 GetAssignedWages() const;
	double GetPlayerTurfPower() const;
	int32 GetHeatSegments() const;
	FC2CDayForecast ComputeDayForecast() const;
	FString GetNextGoalText() const;
	static FString FormatMoney(int32 Value);
	int32 CountQueuedUnitsForRoute(const FString& RouteId) const;
	FString GetSaveFilePathPublic() const { return GetSaveFilePath(); }
	FString GetWorldPropDebugSummary() const { return LastPropDebugSummary; }

	static constexpr int32 BoatCostClean = 12000;
	static constexpr int32 PlaneCostClean = 85000;
	static constexpr int32 WeaponCostDirty = 2500;
	static constexpr int32 MaxWeapons = 10;
	static constexpr double StreetExchangeFeePct = 0.30;

	// Player actions — every action gives immediate toast + activity log confirmation
	void QueueRouteJob(const FString& RouteId, int32 Units);
	void CancelQueuedJob(const FString& JobId);
	void AdvanceDay();
	void BuyOrSwitchProperty(const FString& PropertyId);
	void HireRecruit(const FString& RecruitId);
	void CycleRecruitAssignment(const FString& RecruitId);
	void BuyVehicle(const FString& Kind);
	void BuyWeapon();
	void BuyStashSupply(int32 Units, int32 CostDirty);
	void StreetLaunderCash(int32 DirtyAmount);
	void ResolveTurfWar(const FString& RivalId);
	void StartNewGame();
	void SaveNow(bool bShowToast = true);
	void LoadFromDisk(bool bShowToast = true);
	void ClearActivityLog();
	void DismissToast();
	void PushToast(const FString& Title, const FString& Message, EC2CToastTone Tone, double DurationSec = 6.0);

	// Dev Panel actions (F2 / Dev button)
	void DevAddCash(int32 DirtyDelta, int32 CleanDelta);
	void DevAddStashAndRep(int32 StashDelta, int32 RepDelta);
	void DevSetHeat(double NewHeat);
	void DevUnlockVehicles();
	void DevUnlockAllHubs();

	// Camera / World / UI actions
	void FocusDioramaCamera();
	void ApplySlotVisibilityInWorld();
	void EnsureHudAttached();
	void RequestToggleHelp() { OnToggleHelpRequested.Broadcast(); }
	void RequestToggleDev() { OnToggleDevRequested.Broadcast(); }
	void RequestCloseDrawer() { OnCloseDrawerRequested.Broadcast(); }
	void QuitStandaloneGame();

private:
	void InitCatalog();
	void CreateDefaultState();
	FString GetSaveFilePath() const;
	void LoadOrCreateSave();
	void SaveGameState();
	void CheckVictory();
	void AddActivity(const FString& Message, EC2CToastTone Tone);
	void HandlePostLoadMap(UWorld* LoadedWorld);
	void ApplyCursorModeForWorld(UWorld* World);
	void OpenMapForProperty(const FC2CPropertyDef& Prop);

	TArray<FC2CPropertyDef> Properties;
	TArray<FC2CRouteDef> Routes;
	TArray<FC2CRecruitState> RecruitPool;
	TArray<FC2CRivalDef> Rivals;

	FC2CGameState State;
	FC2CToastState Toast;
	int32 NextJobSeq = 1;
	FString LastPropDebugSummary = TEXT("Not scanned yet.");

	TSharedPtr<SC2CHudWidget> HudWidget;
	TSharedPtr<SWidget> HudOverlayWrapper;
	FDelegateHandle PostLoadMapHandle;
};
