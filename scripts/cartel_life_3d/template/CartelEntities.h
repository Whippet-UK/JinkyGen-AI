#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "GameFramework/Character.h"
#include "CartelTypes.h"
#include "CartelEntities.generated.h"

class UPointLightComponent;
class USceneComponent;
class UStaticMeshComponent;
class UMaterialInstanceDynamic;

/**
 * Physical world station the player walks up to and uses with [E].
 */
UCLASS()
class __CL_API__ ACartelStation : public AActor
{
	GENERATED_BODY()

public:
	ACartelStation();

	void ConfigureStation(ECartelStationKind InKind, const FString& InLabel);
	ECartelStationKind GetStationKind() const { return StationKind; }
	FString GetDisplayLabel() const { return DisplayLabel; }
	FString GetPromptText(class UCartelGameSubsystem* Sub) const;
	void SetStationHidden(bool bInHidden);
	void UpdateCashStackScale(int32 DirtyCashAmount);
	void SetTurfCaptured(bool bCaptured);

protected:
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaTime) override;

private:
	void BuildVisuals();

	UPROPERTY()
	TObjectPtr<USceneComponent> Root;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> BaseMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> AccentMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> DetailMesh;

	UPROPERTY()
	TObjectPtr<UPointLightComponent> BeaconLight;

	UPROPERTY()
	ECartelStationKind StationKind = ECartelStationKind::PackingTable;

	FString DisplayLabel;
	double PulseAccum = 0.0;
};

/**
 * Articulated NPC (Street Buyer, Patrolling Cop, or Owned-Hub Crew Worker).
 * Uses rounded cylinder/sphere articulated proportions, distinct role outfits,
 * and patrol curfew flashlight / chase flashing beacon.
 */
UCLASS()
class __CL_API__ ACartelNPC : public ACharacter
{
	GENERATED_BODY()

public:
	ACartelNPC();

	void ConfigureNpc(ECartelNpcRole InRole, const FString& InName, const TArray<FVector>& InPatrolPoints, int32 InOrderIndex = -1);
	ECartelNpcRole GetRole() const { return Role; }
	FString GetDisplayName() const { return NpcName; }
	int32 GetOrderIndex() const { return OrderIndex; }
	bool IsChasingPlayer() const { return bChasingPlayer; }

	void TriggerDealAnimation();
	void ForceStartChase();
	void ResetToPatrol();
	FString GetPromptText(class UCartelGameSubsystem* Sub) const;

protected:
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaTime) override;

private:
	void BuildProceduralBody();
	void UpdateAnimation(float DeltaTime, float Speed);
	void UpdateBuyerBehavior(float DeltaTime);
	void UpdatePoliceBehavior(float DeltaTime);

	UPROPERTY()
	TObjectPtr<USceneComponent> BodyPivot;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> TorsoMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> HeadMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> HatMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> LeftLegMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> RightLegMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> LeftArmMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> RightArmMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> BeltMesh;

	UPROPERTY()
	TObjectPtr<UPointLightComponent> PoliceBeacon;

	ECartelNpcRole Role = ECartelNpcRole::Buyer;
	FString NpcName;
	TArray<FVector> PatrolPoints;
	int32 CurrentPatrolIdx = 0;
	int32 OrderIndex = -1;
	bool bUsingSkeletalMesh = false;
	bool bChasingPlayer = false;
	double AnimPhase = 0.0;
	double WaveTimer = 0.0;
	double WaitTimer = 0.0;
	double BustCooldown = 0.0;
};

/**
 * Drivable street sedan spawned on the main wet road. Press [F] near it to enter/exit.
 */
UCLASS()
class __CL_API__ ACartelVehicle : public AActor
{
	GENERATED_BODY()

public:
	ACartelVehicle();

	void ApplyDriveInput(float Throttle, float Steering, float DeltaTime);
	void SetHeadlightsActive(bool bActive);
	void SetDriverOccupied(bool bOccupied);
	bool IsOccupied() const { return bDriverInside; }
	FString GetPromptText() const;

protected:
	virtual void BeginPlay() override;

private:
	void BuildCarVisuals();

	UPROPERTY()
	TObjectPtr<USceneComponent> Root;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> ChassisMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> CabinMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> WheelFL;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> WheelFR;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> WheelRL;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> WheelRR;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> CustomCarMesh;

	UPROPERTY()
	TObjectPtr<UPointLightComponent> HeadlightGlow;

	float CurrentSpeed = 0.f;
	bool bDriverInside = false;
};
