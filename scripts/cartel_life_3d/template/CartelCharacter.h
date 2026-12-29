#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "CartelCharacter.generated.h"

class UCameraComponent;
class USpringArmComponent;
class UStaticMeshComponent;

/**
 * Playable character supporting BOTH 1st-person (DDS) and 3rd-person (Schedule I) views.
 * Press V anytime to switch camera mode. WASD move, Shift sprint, C crouch, Space jump, E interact.
 */
UCLASS()
class __CL_API__ ACartelCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	ACartelCharacter();

	virtual void SetupPlayerInputComponent(class UInputComponent* PlayerInputComponent) override;
	virtual void Tick(float DeltaTime) override;

	void ToggleCameraMode();
	bool IsFirstPerson() const { return bFirstPerson; }
	bool IsCrouchingNow() const { return bCrouchingMode; }
	bool IsInsideApartment() const;
	bool IsDrivingCar() const { return bDrivingCar; }
	bool IsHiddenInSpot() const { return bHiddenInSpot; }
	void SetHiddenInSpot(bool bInHidden);
	void ToggleDriveCar();
	void SetSprintBonusMultiplier(float Mult);
	FString GetCurrentInteractPrompt() const { return CurrentInteractPrompt; }

protected:
	virtual void BeginPlay() override;

private:
	void MoveForward(float Value);
	void MoveRight(float Value);
	void Turn(float Value);
	void LookUp(float Value);
	void StartSprint();
	void StopSprint();
	void ToggleCrouchMode();
	void HandleInteract();
	void BuildVisualBody();
	void RefreshInteractTarget();
	void ApplyCameraState();

	UPROPERTY()
	TObjectPtr<USpringArmComponent> CameraBoom;

	UPROPERTY()
	TObjectPtr<UCameraComponent> FollowCamera;

	UPROPERTY()
	TObjectPtr<USceneComponent> BodyPivot;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> TorsoMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> HeadMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> LeftLegMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> RightLegMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> LeftArmMesh;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> RightArmMesh;

	UPROPERTY()
	TArray<TObjectPtr<class USkeletalMeshComponent>> CrowdParts;

	UPROPERTY()
	TObjectPtr<class UAnimSequence> IdleAnim;

	UPROPERTY()
	TObjectPtr<class UAnimSequence> WalkAnim;

	UPROPERTY()
	TObjectPtr<class UAnimSequence> RunAnim;

	UPROPERTY()
	TObjectPtr<class UAnimSequence> ActiveAnim;

	bool bFirstPerson = false; // Default 3rd-person so player sees character immediately; V toggles!
	bool bUsingSkeletalMesh = false;
	bool bSprinting = false;
	bool bCrouchingMode = false;
	bool bDrivingCar = false;
	bool bHiddenInSpot = false;
	float SprintBonusMultiplier = 1.0f;
	float DriveThrottle = 0.f;
	float DriveSteer = 0.f;
	double WalkPhase = 0.0;

	FString CurrentInteractPrompt;
	TWeakObjectPtr<AActor> CurrentInteractActor;
	TWeakObjectPtr<class ACartelVehicle> ActiveCar;
};
