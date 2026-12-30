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
	Dealer
};

UENUM(BlueprintType)
enum class ECartelStrain : uint8
{
	Standard,
	SilverHaze,
	MidnightGold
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
	HidingSpot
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
	// Start from NOTHING on the streets: rob pedestrians -> buy from local dealer -> sell -> launder!
	int32 CashDirty = 0;
	int32 CashClean = 0;
	int32 RawUnits = 0;
	int32 BaggedUnits = 0;
	int32 CuttingAgent = 0;
	double MixPurity = 85.0; // 50..100%
	ECartelStrain ActiveStrain = ECartelStrain::Standard;
	int32 DeadDropReadyUnits = 0;
	int32 Reputation = 0;
	double Heat = 0.0; // 0..100
	double Suspicion = 0.0; // 0..100 while cop sees you

	// Tier 2 - Tier 5 Empire Properties
	bool bOwnsLaundromat = false;
	bool bOwnsGrowHouse = false;
	bool bOwnsWarehouse = false;
	bool bOwnsMansion = false;
	bool bVictoryAchieved = false;

	// Active Crew Delegation
	bool bCrewLookoutHired = false;
	bool bCrewPackerHired = false;
	bool bCrewRunnerHired = false;

	// Rival Turf Control
	bool bTurfAlleyOwned = false;
	bool bTurfNorthOwned = false;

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
	int32 StealthStat = 10;      // Increases through successful robberies
	int32 CharismaStat = 10;     // Increases payouts & loyalty
	bool bHasBodyguard = false;
	bool bOwnsAirport = false;
	bool bOwnsPlane = false;
	int32 PedestriansRobbed = 0;
	FString ActiveEventTitle = TEXT("Quiet Streets");

	TArray<FCartelBuyerOrder> Orders;
	TArray<FCartelActivityEntry> ActivityLog;
};
