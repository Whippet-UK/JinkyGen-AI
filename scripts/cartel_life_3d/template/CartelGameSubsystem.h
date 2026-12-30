#pragma once

#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "Containers/Ticker.h"
#include "CartelTypes.h"
#include "CartelGameSubsystem.generated.h"

class ACartelStation;
class ACartelNPC;
class SCartelHudWidget;

UCLASS()
class __CL_API__ UCartelGameSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()

public:
	virtual void Initialize(FSubsystemCollectionBase& Collection) override;
	virtual void Deinitialize() override;

	const FCartelGameState& GetState() const { return State; }
	const FCartelToastState& GetToast() const { return Toast; }

	bool IsHelpOpen() const { return bHelpOpen; }
	bool IsDevOpen() const { return bDevOpen; }
	bool IsPhoneOpen() const { return bPhoneOpen; }
	bool IsSettingsOpen() const { return bSettingsOpen; }
	bool IsDealOpen() const { return bDealOpen; }
	bool IsVictoryOpen() const { return bVictoryOpen; }
	bool IsRecruitsOpen() const { return bRecruitsOpen; }
	bool IsTurfWarsOpen() const { return bTurfWarsOpen; }
	bool IsPropertiesOpen() const { return bPropertiesOpen; }
	bool IsRoutesOpen() const { return bRoutesOpen; }
	bool IsAnyDrawerOpen() const { return bHelpOpen || bDevOpen || bPhoneOpen || bSettingsOpen || bDealOpen || bVictoryOpen || bRecruitsOpen || bTurfWarsOpen || bPropertiesOpen || bRoutesOpen; }
	bool IsCursorUnlocked() const { return bCursorUnlocked; }
	void ToggleCursorMode();
	int32 GetPhoneTab() const { return PhoneTabIndex; }
	void SetPhoneTab(int32 TabIndex);

	void ToggleHelp();
	void ToggleDevPanel();
	void TogglePhone();
	void ToggleSettings();
	void ToggleRecruits();
	void ToggleTurfWars();
	void ToggleProperties();
	void ToggleRoutes();
	void OpenVictoryScreen();
	void ContinueSandbox();
	void CloseAllDrawers();

	// Graphics & Display settings (persisted via UGameUserSettings)
	void ApplyGraphicsQualityPreset(int32 Level);
	void ApplyResolutionPreset(int32 Width, int32 Height);
	void ApplyWindowModePreset(int32 ModeIndex);
	void ApplyResolutionScalePreset(float ScalePercent);
	void ToggleVSyncSetting();
	void ApplyFpsCapPreset(float Limit);
	FString GetSettingsSummaryText() const;

	void EnsureWorldAndHudReady(UWorld* World);
	void PushToast(const FString& Title, const FString& Message, ECartelToastTone Tone = ECartelToastTone::Info, double DurationSec = 6.0);

	// Gameplay actions
	void InteractWithStation(ACartelStation* Station);
	void InteractWithNpc(ACartelNPC* Npc);
	void OrderRawToDeadDrop(int32 Units, int32 CostClean);
	void OrderCuttingAgent(int32 Units, int32 CostClean);
	void SetBatchStrain(ECartelStrain NewStrain);
	void ResolveDealOffer(int32 OfferTier); // 0=Fair, 1=+15%, 2=+30%
	void HireCrewMember(const FString& RoleKey);
	void BuyUpgrade(const FString& UpgradeKey);
	void ClaimTurf(const FString& TurfKey, bool bBribe);
	void NegotiateTruce(const FString& FactionKey);
	void BribeCorruptCop();
	void BailOutCrewMember(const FString& RoleKey);
	void BoostCrewMorale();
	void RunStreetErrand(const FString& ErrandKey);
	void BuyAirportAsset(const FString& AssetKey);
	void RunOverseasSmuggling();
	void FastTravelToZone(const FString& ZoneName);
	void AcceptOrder(int32 OrderIndex);
	void SleepNextDay();
	void AddSuspicion(double Delta);
	void HandlePlayerBusted();
	void PlayCartelSfx(const FString& HookName);

	// Rich Citizens, Recruits & Endless Gang Takeover Plots (v1.6.443)
	static FString GetWealthTierLabel(ECartelWealthTier Tier);
	static FString GetRecruitRoleLabel(ECartelRecruitRole Role);
	static FString GetPlotKindLabel(ECartelPlotKind Kind);
	FCartelCitizenProfile GenerateCitizenProfile(ECartelWealthTier Tier, const FString& SourceFaction = TEXT("Civilian"), int32 MinLevel = 1);
	void EnsureCitizensAndPlotsInitialized();
	void RefreshAvailableCitizens();
	void SpawnRivalWavePlot(bool bSilent = false);
	int32 GetMaxRecruitCapacity() const;
	bool CanHireCitizen(const FCartelCitizenProfile& C, FString& OutReason) const;
	bool CanAssignRecruitToRole(const FCartelCitizenProfile& C, ECartelRecruitRole Role, FString& OutReason) const;
	bool HireCitizenById(const FString& CitizenId);
	bool FireRecruitById(const FString& CitizenId);
	bool CycleRecruitRole(const FString& CitizenId);
	bool BoostRecruitLoyalty(const FString& CitizenId);
	bool HealRecruitById(const FString& CitizenId);
	bool AttackTakeoverPlot(const FString& PlotId, bool bBribe);
	TArray<FCartelCitizenProfile> GetProximityRecruits(UWorld* World, int32 MaxCount = 3) const;
	int32 GetTotalBodyguardPower() const;
	int32 GetTotalExecWashBonus() const;
	double GetTotalBrokerDealMultiplier() const;
	int32 GetTotalPlotIncomePerDay() const;
	int32 GetOwnedPlotCount() const;
	int32 GetRivalPlotCount() const;
	bool GetCitizenProfileByName(const FString& NpcName, FCartelCitizenProfile& OutProfile) const;
	FString GetPropertiesSummaryText() const;
	FString GetRoutesSummaryText() const;

	// v1.6.444 Dynamic Heat Districts, Defense Upgrades, Loyalty Quests & Banners
	double GetDistrictHeat(const FString& DistrictName) const;
	void AddDistrictHeat(const FString& DistrictName, double Delta);
	FString GetAllDistrictHeatSummary() const;
	static FString GetSecurityUpgradeLabel(int32 Level);
	int32 GetPlotDefenseUpgradeCost(int32 CurrentLevel) const;
	bool UpgradePlotDefense(const FString& PlotId);
	bool CompleteLoyaltyMission(const FString& CitizenId);
	void ApplyPlotBannerVisuals();

	// v1.6.445 Physical Plot Guards, Interactive World Map & Quick-Buy Gear/Properties
	void SyncPlotGuardActors();
	int32 GetPlotGuardCount(const FString& PlotId) const;
	void GetDistrictPlotCounts(const FString& DistrictName, int32& OutOwned, int32& OutRival, bool& OutHasBoss) const;
	static FString GetHomeTierLabel(int32 Tier);
	static FString GetVehicleTierLabel(int32 Tier);
	static FString GetWeaponTierLabel(int32 Tier);
	int32 GetNextHomeTierCost() const;
	int32 GetNextVehicleTierCost() const;
	int32 GetNextWeaponTierCost() const;
	bool BuyCoreProperty(const FString& PropertyKey);
	bool BuyNextHomeTier();
	bool BuyNextVehicleTier();
	bool BuyNextWeaponTier();

	// Save / Load (3 slots)
	bool SaveSlot(int32 SlotIndex, bool bSilent = false);
	bool LoadSlot(int32 SlotIndex, bool bRestorePosition = false);
	bool DoesSlotExist(int32 SlotIndex) const;
	FString GetSlotPath(int32 SlotIndex) const;
	FString GetActiveSaveSummary() const;
	void ResetNewGame();

	// Dev cheats
	void DevAddDirtyCash(int32 Amount);
	void DevAddCleanCash(int32 Amount);
	void DevAddRawAndBags(int32 RawAmount, int32 BagAmount);
	void DevClearHeat();
	void DevToggleLaundromat();
	void DevToggleGrowHouse();
	void DevToggleWarehouse();
	void DevToggleMansion();
	void DevClaimAllTurf();
	void DevAdvanceTimeHours(double DeltaHours);
	void DevTriggerPoliceChase();
	void DevTeleportToZone(const FString& ZoneName);
	void DevSpawnFreshOrders();

	// Formatting & HUD helpers
	static FString FormatMoney(int32 Amount);
	static FString GetStrainLabel(ECartelStrain Strain);
	int32 GetWantedStars() const;
	FString GetWantedStarsString() const;
	int32 GetHeatBribeCost() const;
	int32 GetCrewBailCost() const;
	int32 GetTurfBribeCost(const FString& TurfKey) const;
	double GetMarketMultiplierForSale(const FString& SpotHint, ECartelStrain Strain) const;
	bool HasAnyBustedCrew() const;
	int32 GetBuyerLoyalty(const FString& BuyerName) const;
	void AddBuyerLoyalty(const FString& BuyerName, int32 Delta);
	FString GetPendingDealSummary() const;
	FString GetVictoryStatsText() const;
	FString GetOpsAndTravelSummary() const;
	FString FormatClock() const;
	bool IsCurfewActive() const;
	int32 GetCarryCapacity() const;
	int32 GetCarriedCount() const;
	double GetHeatMultiplier() const;
	FString GetRankTitle() const;
	bool GetActiveObjectiveLocation(FVector& OutLocation, FString& OutLabel) const;
	FString GetObjectiveCompassText() const;
	FString GetActiveObjectiveText() const;
	FString GetNextStepHint() const;
	FString GetDebugSummary() const;
	int32 GetUiRevision() const { return UiRevision; }

	// Map-adaptive bounds & safe zones (works on built-in 220m city AND Fab maps like Downtown West!)
	FVector GetWorldMinBounds() const { return WorldMinBounds; }
	FVector GetWorldMaxBounds() const { return WorldMaxBounds; }
	bool IsPointInsideSafeZone(const FVector& Loc, bool bApartmentOnly = false) const;
	FVector GetZoneLocation(const FString& ZoneName) const;

private:
	void OnPostLoadMap(UWorld* LoadedWorld);
	bool HandleTick(float DeltaTime);
	void AttachHudWidget(UWorld* World);
	void PopulateWorldEntities(UWorld* World);
	void BuildFallbackStreetBlock(UWorld* World);
	void RecomputeWorldBounds(UWorld* World);
	void ApplyMoodyExposureSettings(UWorld* World);
	void SpawnDailyOrders();
	void RollDailyMarketAndEvent();
	void ApplyCashPalletVisibility();
	void ApplyCrewVisibility();
	void ApplyTurfVisuals();
	void ApplyUpgradeEffectsToPlayer();
	void UpdateSunLighting(UWorld* World);
	void LogActivity(const FString& Message, ECartelToastTone Tone = ECartelToastTone::Info);
	void UpdateObjectiveBeacon();
	void SyncPlayerInputMode();
	void BumpRevision() { ++UiRevision; }

	FVector WorldMinBounds = FVector(-10600.f, -10600.f, 0.f);
	FVector WorldMaxBounds = FVector(10600.f, 10600.f, 0.f);

	UPROPERTY()
	FCartelGameState State;

	UPROPERTY()
	FCartelToastState Toast;

	bool bHelpOpen = false;
	bool bDevOpen = false;
	bool bPhoneOpen = false;
	bool bSettingsOpen = false;
	bool bDealOpen = false;
	bool bVictoryOpen = false;
	bool bRecruitsOpen = false;
	bool bTurfWarsOpen = false;
	bool bPropertiesOpen = false;
	bool bRoutesOpen = false;
	bool bCursorUnlocked = false;
	int32 PhoneTabIndex = -1; // -1 = Home Screen, 0..3 = Apps
	int32 PendingDealOrderIndex = -1;
	FString PendingDealBuyerName;
	TWeakObjectPtr<ACartelNPC> PendingDealNpc;
	TWeakObjectPtr<AActor> ObjectiveBeaconActor;
	bool bWorldPopulatedForCurrentMap = false;
	bool bPendingRestoreZoneOnSpawn = false;
	int32 UiRevision = 1;
	double TimeAccumSeconds = 0.0;
	double AutoSaveTimerSeconds = 0.0;
	FString LastSaveStatus = TEXT("No save loaded yet");

	TWeakObjectPtr<UWorld> CachedWorld;
	TSharedPtr<SCartelHudWidget> HudWidget;
	TSharedPtr<SWidget> HudRootOverlay;
	FDelegateHandle PostLoadMapHandle;
	FTSTicker::FDelegateHandle TickerHandle;
};
