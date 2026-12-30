#pragma once

#include "CoreMinimal.h"
#include "CartelTypes.generated.h"

UENUM(BlueprintType)
enum class ECartelToastTone : uint8
{
	Info,
	Success,
	Warning,
	Error
};

UENUM(BlueprintType)
enum class ECartelNpcRole : uint8
{
	Buyer,
	Police,
	Crew,
	Rival,
	Pedestrian,
	Dealer,
	CorruptCop
};

UENUM(BlueprintType)
enum class ECartelStrain : uint8
{
	Standard,
	SilverHaze,
	MidnightGold
};

UENUM(BlueprintType)
enum class ECartelVehicleKind : uint8
{
	PlayerSedan,
	TrafficCar,
	CargoVan,
	FreightLorry,
	CityCoach,
	TrashTruck,
	PoliceCruiser
};

UENUM(BlueprintType)
enum class ECartelStationKind : uint8
{
	PackingTable,
	MixingTable,
	DeadDrop,
	StreetExchange,
	LaundromatCounter,
	ApartmentBed,
	CashPallet,
	LaundromatBuySign,
	GrowHouseSign,
	GrowHouseRack,
	WarehouseSign,
	WarehouseRack,
	MansionSign,
	VaultDesk,
	TurfMarker,
	HidingSpot,
	ErrandBoard,
	FastTravelSign
};

UENUM(BlueprintType)
enum class ECartelWealthTier : uint8
{
	Destitute,     // Can yield $0 on robbery; easy recruit, low-tier jobs
	Poor,          // $0-$35
	WorkingClass,  // $15-$120
	MiddleClass,   // $60-$380
	Wealthy,       // $250-$1,200 (requires Rep/Home/Charisma, high-money jobs only!)
	Elite,         // $800-$3,800 (requires high Rep/Mansion/Charisma, executive jobs only!)
	Tycoon         // $2,500-$9,500 (endgame boss/financier recruit, elite jobs only!)
};

UENUM(BlueprintType)
enum class ECartelRecruitRole : uint8
{
	Unassigned,
	Lookout,          // Low+ tier: reduces police suspicion
	StreetRunner,     // Low-Middle tier only (Wealthy+ refuse!)
	WarehousePacker,  // Low-Middle tier only (Wealthy+ refuse!)
	Bodyguard,        // Any combat-capable: protects player in fights/robberies
	PlotGuard,        // Defends owned takeover plots from rival counter-raids
	BusinessExec,     // Wealthy+ / high FinanceSkill: huge daily cash wash bonus
	SyndicateBroker   // Wealthy+ / high CharismaSkill: massive deal & smuggling multiplier
};

UENUM(BlueprintType)
enum class ECartelPlotKind : uint8
{
	Shopfront,
	Warehouse,
	Nightclub,
	Hideout,
	TechFront
};

USTRUCT()
struct FCartelCitizenProfile
{
	GENERATED_BODY()

	FString CitizenId;
	FString Name;
	FString JobTitle = TEXT("Local");
	ECartelWealthTier WealthTier = ECartelWealthTier::WorkingClass;
	int32 Level = 1; // 1..15

	// Core stats (1..100)
	int32 MaxHp = 100;
	int32 Hp = 100;
	int32 Muscle = 12;          // Combat / intimidation
	int32 Stealth = 12;         // Robbery / evasion / lookout
	int32 Charisma = 12;        // Influence / negotiation / buyer bonus
	int32 Protection = 10;      // Bodyguarding & plot defense
	int32 Weapons = 10;         // Weapon mastery (+ WeaponTier)
	int32 WeaponTier = 0;       // 0..5
	int32 Loyalty = 75;         // 0..100 (low loyalty risks defection after takeover!)

	// Job-specific skills (1..100)
	int32 LogisticsSkill = 10;  // Warehouse packing & cargo throughput
	int32 FinanceSkill = 10;    // Business laundering cap & fee reduction
	int32 StreetSkill = 10;     // Street runner sales payout

	// Robbery loot bounds (derived from WealthTier; Destitute/Poor can be $0!)
	int32 MinRobCash = 0;
	int32 MaxRobCash = 40;

	// Hiring requirements & status
	int32 HireFeeClean = 250;
	int32 MinReputationReq = 0;
	int32 MinCharismaReq = 10;
	int32 MinHomeTierReq = 0; // 0=Street, 1=Room, 2=Apt, 3=House, 4=Mansion
	bool bHired = false;
	bool bBusted = false;
	bool bCapturedFromRival = false;
	bool bLoyaltyQuestActive = false;
	bool bRobbedToday = false;
	FString SourceFaction = TEXT("Civilian");
	FString AssignedPlotId;
	ECartelRecruitRole AssignedRole = ECartelRecruitRole::Unassigned;
};

USTRUCT()
struct FCartelTakeoverPlot
{
	GENERATED_BODY()

	FString PlotId;
	FString Name;
	FString District = TEXT("Downtown");
	ECartelPlotKind Kind = ECartelPlotKind::Shopfront;
	FString OwnerFaction = TEXT("Redline"); // "Player" or rival faction name
	int32 Tier = 1;                         // 1..5 (scales endlessly with rival waves!)
	int32 DailyDirtyIncome = 280;
	int32 DailyWashCapBonus = 0;
	int32 RecruitCapBonus = 2;
	int32 BribeCostDirty = 1800;
	int32 GarrisonPower = 26;
	int32 DefenseLevel = 1;
	int32 SecurityUpgradeLevel = 0; // 0=None, 1=CCTV, 2=Armored Shutters, 3=Turrets & Alarms
	int32 RaidCooldownDays = 0;
	bool bProceduralWave = false;
	bool bIsBossStronghold = false;
	FString BossLieutenantName;
	TArray<FCartelCitizenProfile> Defenders; // Surviving defenders transfer to Player on takeover!
};

USTRUCT()
struct FCartelBuyerOrder
{
	GENERATED_BODY()

	FString OrderId;
	FString BuyerName;
	int32 BagsWanted = 2;
	int32 PayoutDirty = 260;
	bool bAccepted = false;
	bool bCompleted = false;
	FString SpotHint = TEXT("Street Corner");
	ECartelStrain PreferredStrain = ECartelStrain::Standard;
};

USTRUCT()
struct FCartelActivityEntry
{
	GENERATED_BODY()

	int32 Day = 1;
	FString TimeLabel;
	FString Message;
	ECartelToastTone Tone = ECartelToastTone::Info;
};

USTRUCT()
struct FCartelToastState
{
	GENERATED_BODY()

	bool bVisible = false;
	FString Title;
	FString Message;
	ECartelToastTone Tone = ECartelToastTone::Info;
	double ExpiresAtSeconds = 0.0;
};

USTRUCT()
struct FCartelGameState
{
	GENERATED_BODY()

	int32 Day = 1;
	double TimeOfDayHours = 9.5; // 0..24 (21:00 - 05:00 = Police Curfew!)
	// Start from NOTHING on the streets: rob pedestrians or run clean errands -> buy from local dealer -> sell -> launder!
	int32 CashDirty = 0;
	int32 CashClean = 0;
	int32 RawUnits = 0;
	int32 BaggedUnits = 0;
	int32 CuttingAgent = 0;
	double MixPurity = 85.0; // 50..100%
	ECartelStrain ActiveStrain = ECartelStrain::Standard;
	int32 DeadDropReadyUnits = 0;
	int32 Reputation = 0;
	double Heat = 0.0; // 0..100 (maps smoothly to Wanted Stars 0..5)
	double Suspicion = 0.0; // 0..100 while cop sees you

	// Tier 2 - Tier 5 Empire Properties
	bool bOwnsLaundromat = false;
	bool bOwnsGrowHouse = false;
	bool bOwnsWarehouse = false;
	bool bOwnsMansion = false;
	bool bVictoryAchieved = false;

	// Active Crew Delegation + Bailout / Morale
	bool bCrewLookoutHired = false;
	bool bCrewPackerHired = false;
	bool bCrewRunnerHired = false;
	bool bCrewLookoutBusted = false;
	bool bCrewPackerBusted = false;
	bool bCrewRunnerBusted = false;
	int32 CrewMorale = 80; // 0..100 (>=70 gives +1 overnight bonus output!)

	// Rival Turf Control & Cartel Diplomacy
	bool bTurfAlleyOwned = false;
	bool bTurfNorthOwned = false;
	int32 RedlineStanding = 40; // 0..100 (70+ friendly discount & goodwill)
	int32 JackalsStanding = 40; // 0..100
	int32 RedlineTruceDays = 0; // >0 prevents rival skirmishes overnight
	int32 JackalsTruceDays = 0;

	// Black Market Upgrades
	int32 BackpackLevel = 1;   // 1->12, 2->24, 3->48 total raw+bags carry cap
	int32 ShoeLevel = 1;       // +15% sprint speed per level above 1
	int32 ScramblerLevel = 1;  // -20% Heat gain per level above 1
	int32 SecurityLevel = 1;   // Turf win bonus & lower bust fines

	// Buyer Loyalty (indexed: 0 Marco, 1 Nadia, 2 Trev)
	int32 LoyaltyMarco = 0;
	int32 LoyaltyNadia = 0;
	int32 LoyaltyTrev = 0;

	int32 LaundromatPendingDirty = 0;
	int32 ActiveSaveSlot = 1;
	int32 CompletedDeals = 0;
	int32 TimesBusted = 0;
	int32 TotalDirtyEarned = 0;
	int32 TotalCashWashed = 0;
	int32 BestPuritySold = 85;

	// v2 Street-to-Empire progression & stats
	int32 HomeTier = 0;          // 0=Street, 1=Room, 2=Apartment, 3=House, 4=Mansion
	int32 WarehouseTier = 0;     // 0=None, 1=Small(+5), 2=Medium(+15), 3=Large(+50)
	int32 VehicleTier = 0;       // 0=Foot, 1=Sedan, 2=Van, 3=SUV, 4=Lorry, 5=Coach
	int32 WeaponTier = 0;        // 0=Fists, 1=Knife, 2=Bat, 3=Pistol, 4=SMG, 5=Rifle
	int32 CombatStat = 10;       // Increases through fights & weapons
	int32 StealthStat = 10;      // Increases through successful robberies & lookouts
	int32 CharismaStat = 10;     // Increases payouts & loyalty
	bool bHasBodyguard = false;
	bool bOwnsAirport = false;
	bool bOwnsPlane = false;
	bool bSmugglingRunDoneToday = false;
	int32 PedestriansRobbed = 0;
	FString ActiveEventTitle = TEXT("Quiet Streets");

	// Dynamic Market Demand Spikes (+35% payout on daily target neighborhood/strain)
	ECartelStrain DemandSpikeStrain = ECartelStrain::SilverHaze;
	FString DemandSpikeNeighborhood = TEXT("Main Corner");
	double DemandSpikeMultiplier = 1.35;
	FString MarketEventTitle = TEXT("Shortage: Silver Haze +35% @ Main Corner");

	// Street Errands / Odd Jobs (low-heat clean cash start)
	int32 ErrandsCompletedToday = 0; // max 3 per day
	int32 TotalErrandsCompleted = 0;
	int32 BribesPaidCount = 0;

	// Persistent Auto-Save & Fast Travel location
	FString CurrentZoneName = TEXT("MainCity");
	FString LastAutoSaveLabel = TEXT("Pending");

	// v1.6.443 Rich Citizen Roster, Recruits & Endless Gang Takeover Plots
	int32 RivalWaveNumber = 1;
	int32 PlotsTakenOverCount = 0;
	int32 RecruitsCapturedCount = 0;
	int32 NextCitizenSerial = 1;
	int32 NextPlotSerial = 1;
	TArray<FCartelCitizenProfile> AvailableCitizens;
	TArray<FCartelCitizenProfile> RecruitedCrew;
	TArray<FCartelTakeoverPlot> TakeoverPlots;

	// v1.6.444 Dynamic Heat Districts, Boss Lieutenants & Loyalty Missions
	double HeatMainCity = 0.0;
	double HeatWarehouses = 0.0;
	double HeatMansion = 0.0;
	double HeatAirport = 0.0;
	int32 BossesDefeatedCount = 0;
	int32 LoyaltyQuestsCompleted = 0;
	int32 BetrayalEventsCount = 0;

	TArray<FCartelBuyerOrder> Orders;
	TArray<FCartelActivityEntry> ActivityLog;
};
