#pragma once

#include "CoreMinimal.h"

enum class EC2CToastTone : uint8
{
	Info,
	Success,
	Warning,
	Error
};

struct FC2CPropertyDef
{
	FString PropertyId;
	int32 Tier = 1;
	FString DisplayName;
	FString MapName;
	int32 DirtyCost = 0;
	int32 CleanCost = 0;
	int32 StashCapacity = 40;
	int32 WorkerSlots = 1;
	double ProductionRatePerDay = 0.0;
	int32 LaunderingRatePerDay = 0;
	double LaunderingFeePct = 0.0;
	double HeatGenerationPerDay = 0.0;
	double HeatReductionPerDay = 0.0;
	FString RoleHint;
};

struct FC2CRouteDef
{
	FString Id;
	FString DisplayName;
	FString RegionCode;
	double RiskRating = 18.0;
	int32 TravelDays = 1;
	double SellPriceMultiplier = 1.35;
	bool bRequiresBoat = false;
	bool bRequiresPlane = false;
	int32 MinRep = 0;
};

struct FC2CRecruitState
{
	FString Id;
	FString DisplayName;
	FString Alias;
	FString AssignedPropertyId;
	int32 DailyWage = 190;
	int32 HireCost = 0;
	FString Perk;
	int32 Stealth = 5;
	int32 Muscle = 5;
	int32 Negotiation = 5;
	int32 Logistics = 5;
	int32 Loyalty = 5;
};

struct FC2CRivalDef
{
	FString Id;
	FString BossName;
	FString SyndicateName;
	FString DistrictId;
	double BasePower = 30.0;
};

struct FC2CQueuedJob
{
	FString JobId;
	FString Kind; // "route"
	FString TargetId; // route id
	FString Label;
	int32 Units = 0;
	int32 EstimatedDirtyCash = 0;
	double EstimatedHeat = 0.0;
	int32 EstimatedRep = 0;
};

struct FC2CActivityEntry
{
	int32 Day = 1;
	FString TimeLabel;
	FString Message;
	EC2CToastTone Tone = EC2CToastTone::Info;
};

struct FC2CToastState
{
	bool bVisible = false;
	FString Title;
	FString Message;
	EC2CToastTone Tone = EC2CToastTone::Info;
	double ExpiresAtSeconds = 0.0;
};

struct FC2CDayForecast
{
	int32 PendingRouteUnits = 0;
	int32 PendingRouteDirtyCash = 0;
	double PendingRouteHeat = 0.0;
	int32 PendingRouteRep = 0;
	int32 ProducedStash = 0;
	int32 LaunderedGross = 0;
	int32 LaunderingFees = 0;
	int32 WagesPaid = 0;
	double NetHeatDelta = 0.0;
	double ProjectedHeat = 10.0;
	bool bRaidRisk = false;
};

struct FC2CGameState
{
	int32 Day = 1;
	int32 CashDirty = 3200;
	int32 CashClean = 1500;
	int32 Reputation = 5;
	double Heat = 10.0;
	int32 StashUnits = 18;
	FString ActivePropertyId = TEXT("friends_couch");
	TArray<FString> OwnedPropertyIds;
	int32 OwnedWeapons = 1;
	bool bOwnsBoat = false;
	bool bOwnsPlane = false;
	TArray<FC2CRecruitState> Recruits;
	TArray<FString> DefeatedRivalIds;
	TArray<FC2CQueuedJob> QueuedJobs;
	TArray<FC2CActivityEntry> ActivityLog;
	bool bVictory = false;
	FString LastEvent;
};
