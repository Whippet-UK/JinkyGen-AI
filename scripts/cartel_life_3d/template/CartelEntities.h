#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "GameFramework/Character.h"
#include "CartelTypes.h"
#include "CartelEntities.generated.h"

class UAnimSequence;
class UPointLightComponent;
class USceneComponent;
class USkeletalMeshComponent;
class UStaticMeshComponent;
class UMaterialInstanceDynamic;

/**
 * Shared loader helpers for real Epic/Fab assets (CitySampleCrowd MetaHuman-grade
 * outfits/heads/animations + ground raycasting for real maps like Downtown_West).
 */
struct __CL_API__ FCartelRealAssets
{
	static bool AssembleCrowdCharacter(
		USkeletalMeshComponent* MasterMesh,
		AActor* Owner,
		TArray<TObjectPtr<USkeletalMeshComponent>>& OutParts,
		const FString& HeadSubfolder,
		const TArray<const TCHAR*>& OutfitMeshPaths,
		const FLinearColor& OptionalTint = FLinearColor(0.f, 0.f, 0.f, 0.f),
		bool bFemale = false,
		const FLinearColor& PantsTint = FLinearColor(0.f, 0.f, 0.f, 0.f));

	static UAnimSequence* FindCrowdAnim(const TCHAR* NameHint);

	static void UpdateCrowdLocomotionAnim(
		USkeletalMeshComponent* MasterMesh,
		UAnimSequence* IdleAnim,
		UAnimSequence* WalkAnim,
		UAnimSequence* RunAnim,
		TObjectPtr<UAnimSequence>& InOutActiveAnim,
		float Speed2D);

	static FVector SnapPointToGround(UWorld* World, const FVector& Point, float FallbackZ = 0.f);
};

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
	void SetCitizenId(const FString& InCitizenId) { CitizenId = InCitizenId; }
	FString GetCitizenId() const { return CitizenId; }
	FString GetPromptText(class UCartelGameSubsystem* Sub) const;

	FString CitizenId;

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

	UPROPERTY()
	TArray<TObjectPtr<USkeletalMeshComponent>> CrowdParts;

	UPROPERTY()
	TObjectPtr<UAnimSequence> IdleAnim;

	UPROPERTY()
	TObjectPtr<UAnimSequence> WalkAnim;

	UPROPERTY()
	TObjectPtr<UAnimSequence> RunAnim;

	UPROPERTY()
	TObjectPtr<UAnimSequence> ActiveAnim;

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
 * Drivable & ambient-traffic CitySampleVehicles actor (sedan, van, lorry, coach, trash truck, police cruiser).
 * Press [F] near any vehicle to drive/hijack it and [F] again to exit.
 */
UCLASS()
class __CL_API__ ACartelVehicle : public AActor
{
	GENERATED_BODY()

public:
	ACartelVehicle();

	void ConfigureVehicle(
		ECartelVehicleKind InKind,
		const FString& InFolderHint,
		const FString& InDisplayLabel,
		const TArray<FVector>& InRoutePoints = {},
		float InCruiseSpeed = 380.f);
	void ApplyDriveInput(float Throttle, float Steering, float DeltaTime);
	void SetHeadlightsActive(bool bActive);
	void SetDriverOccupied(bool bOccupied);
	bool IsOccupied() const { return bDriverInside; }
	bool IsTrafficActive() const { return bTrafficActive && !bDriverInside; }
	ECartelVehicleKind GetVehicleKind() const { return VehicleKind; }
	FString GetVehicleLabel() const { return DisplayLabel; }
	FString GetPromptText() const;

protected:
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaTime) override;

private:
	void BuildCarVisuals();
	void UpdateTrafficCruise(float DeltaTime);

	UPROPERTY()
	TObjectPtr<USceneComponent> Root;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> ChassisMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> CabinMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> LightbarMesh;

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
	TObjectPtr<UStaticMeshComponent> RealCarGlass;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> RealWheelFL;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> RealWheelFR;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> RealWheelRL;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> RealWheelRR;

	UPROPERTY()
	TObjectPtr<UPointLightComponent> HeadlightGlow;

	UPROPERTY()
	TObjectPtr<UPointLightComponent> PoliceBeaconRed;

	UPROPERTY()
	TObjectPtr<UPointLightComponent> PoliceBeaconBlue;

	ECartelVehicleKind VehicleKind = ECartelVehicleKind::PlayerSedan;
	FString FolderHint = TEXT("vehicle06_Car");
	FString DisplayLabel = TEXT("Street Sedan");
	TArray<FVector> RoutePoints;
	int32 CurrentRouteIdx = 0;
	float CruiseSpeed = 380.f;
	bool bTrafficActive = false;
	bool bVisualsBuilt = false;
	double SirenPhase = 0.0;

	float CurrentSpeed = 0.f;
	float WheelSpinPitch = 0.f;
	float FrontSteerYaw = 0.f;
	bool bUsingRealMultiMeshCar = false;
	bool bDriverInside = false;
};
