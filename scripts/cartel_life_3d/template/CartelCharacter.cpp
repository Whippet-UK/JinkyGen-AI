#include "CartelCharacter.h"
#include "CartelEntities.h"
#include "CartelGameSubsystem.h"

#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/InputComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/GameInstance.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Animation/AnimInstance.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"

static UMaterialInstanceDynamic* MakePlayerMat(UPrimitiveComponent* Comp, const FLinearColor& Color)
{
	if (!Comp) return nullptr;
	UMaterialInterface* BaseMat = LoadObject<UMaterialInterface>(nullptr, TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	if (!BaseMat) return nullptr;
	UMaterialInstanceDynamic* MID = UMaterialInstanceDynamic::Create(BaseMat, Comp);
	if (MID)
	{
		MID->SetVectorParameterValue(TEXT("Color"), Color);
		MID->SetScalarParameterValue(TEXT("Roughness"), 0.55f);
		Comp->SetMaterial(0, MID);
	}
	return MID;
}

ACartelCharacter::ACartelCharacter()
{
	PrimaryActorTick.bCanEverTick = true;

	GetCapsuleComponent()->InitCapsuleSize(34.f, 88.f);

	bUseControllerRotationPitch = false;
	bUseControllerRotationYaw = false;
	bUseControllerRotationRoll = false;

	GetCharacterMovement()->bOrientRotationToMovement = true;
	GetCharacterMovement()->RotationRate = FRotator(0.f, 540.f, 0.f);
	GetCharacterMovement()->JumpZVelocity = 430.f;
	GetCharacterMovement()->AirControl = 0.25f;
	GetCharacterMovement()->MaxWalkSpeed = 340.f;

	CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
	CameraBoom->SetupAttachment(GetCapsuleComponent());
	CameraBoom->TargetArmLength = 310.f;
	CameraBoom->SocketOffset = FVector(0.f, 55.f, 52.f);
	CameraBoom->bUsePawnControlRotation = true;
	CameraBoom->bDoCollisionTest = true;

	FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
	FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
	FollowCamera->bUsePawnControlRotation = false;

	BodyPivot = CreateDefaultSubobject<USceneComponent>(TEXT("BodyPivot"));
	BodyPivot->SetupAttachment(GetCapsuleComponent());
	BodyPivot->SetRelativeLocation(FVector(0.f, 0.f, -88.f));

	TorsoMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("TorsoMesh"));
	TorsoMesh->SetupAttachment(BodyPivot);
	TorsoMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	HeadMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("HeadMesh"));
	HeadMesh->SetupAttachment(BodyPivot);
	HeadMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	LeftLegMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("LeftLegMesh"));
	LeftLegMesh->SetupAttachment(BodyPivot);
	LeftLegMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	RightLegMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("RightLegMesh"));
	RightLegMesh->SetupAttachment(BodyPivot);
	RightLegMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	LeftArmMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("LeftArmMesh"));
	LeftArmMesh->SetupAttachment(BodyPivot);
	LeftArmMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	RightArmMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("RightArmMesh"));
	RightArmMesh->SetupAttachment(BodyPivot);
	RightArmMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void ACartelCharacter::BeginPlay()
{
	Super::BeginPlay();
	BuildVisualBody();
	ApplyCameraState();
}

void ACartelCharacter::BuildVisualBody()
{
	// Auto-load real skeletal mesh if user dropped one into /Game/CartelLife/Characters/
	static const TCHAR* PlayerMeshPaths[] = {
		TEXT("/Game/CartelLife/Characters/SK_Player.SK_Player"),
		TEXT("/Game/CartelLife/Characters/SK_NPC.SK_NPC"),
	};
	for (const TCHAR* MeshPath : PlayerMeshPaths)
	{
		if (USkeletalMesh* SkMesh = LoadObject<USkeletalMesh>(nullptr, MeshPath))
		{
			if (USkeletalMeshComponent* SkComp = GetMesh())
			{
				SkComp->SetSkeletalMeshAsset(SkMesh);
				SkComp->SetRelativeLocation(FVector(0.f, 0.f, -88.f));
				SkComp->SetRelativeRotation(FRotator(0.f, -90.f, 0.f));
				SkComp->SetVisibility(true, true);
				if (UClass* AnimCls = LoadClass<UAnimInstance>(nullptr, TEXT("/Game/CartelLife/Characters/ABP_CartelHuman.ABP_CartelHuman_C")))
				{
					SkComp->SetAnimInstanceClass(AnimCls);
				}
				bUsingSkeletalMesh = true;
				if (BodyPivot) BodyPivot->SetVisibility(false, true);
				return;
			}
		}
	}

	bUsingSkeletalMesh = false;
	// Auto-assemble full dressed photorealistic CitySampleCrowd player (m_004 face + streetwear + Idle/Walk/Run anim)
	const TArray<const TCHAR*> PlayerOutfit = {
		TEXT("/Game/CitySampleCrowd/Character/Male/NormalWeight/Meshes/m_tal_nrw_crewneck.m_tal_nrw_crewneck"),
		TEXT("/Game/CitySampleCrowd/Character/Male/NormalWeight/Meshes/m_tal_nrw_jeans_belt.m_tal_nrw_jeans_belt"),
		TEXT("/Game/CitySampleCrowd/Character/Male/NormalWeight/Meshes/m_tal_nrw_oxfords.m_tal_nrw_oxfords"),
	};
	if (FCartelRealAssets::AssembleCrowdCharacter(GetMesh(), this, CrowdParts, TEXT("m_004"), PlayerOutfit))
	{
		IdleAnim = FCartelRealAssets::FindCrowdAnim(TEXT("MTN_N_Idle"));
		WalkAnim = FCartelRealAssets::FindCrowdAnim(TEXT("MTN_N_Walk_F"));
		RunAnim = FCartelRealAssets::FindCrowdAnim(TEXT("MTN_N_WalkQuickly_F"));
		ActiveAnim = nullptr;
		FCartelRealAssets::UpdateCrowdLocomotionAnim(GetMesh(), IdleAnim, WalkAnim, RunAnim, ActiveAnim, 0.f);
		bUsingSkeletalMesh = true;
		if (BodyPivot) BodyPivot->SetVisibility(false, true);
		return;
	}

	UStaticMesh* Cube = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cube.Cube"));
	UStaticMesh* Sphere = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	UStaticMesh* Cyl = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	UStaticMesh* LimbShape = Cyl ? Cyl : Cube;
	if (!LimbShape || !Sphere) return;

	const FLinearColor HoodieColor(0.11f, 0.13f, 0.16f, 1.f); // Dark street hoodie
	const FLinearColor TrimColor(0.95f, 0.65f, 0.10f, 1.f);   // Gold player accent
	const FLinearColor SkinColor(0.76f, 0.58f, 0.45f, 1.f);

	TorsoMesh->SetStaticMesh(LimbShape);
	TorsoMesh->SetRelativeLocation(FVector(0.f, 0.f, 118.f));
	TorsoMesh->SetRelativeScale3D(FVector(0.32f, 0.46f, 0.62f));
	MakePlayerMat(TorsoMesh, HoodieColor);

	HeadMesh->SetStaticMesh(Sphere);
	HeadMesh->SetRelativeLocation(FVector(0.f, 0.f, 162.f));
	HeadMesh->SetRelativeScale3D(FVector(0.27f, 0.27f, 0.29f));
	MakePlayerMat(HeadMesh, SkinColor);

	auto InitLimb = [&](UStaticMeshComponent* LimbMesh, const FVector& Loc, const FVector& Scale, const FLinearColor& Col) {
		if (!LimbMesh) return;
		LimbMesh->SetStaticMesh(LimbShape);
		LimbMesh->SetRelativeLocation(Loc);
		LimbMesh->SetRelativeScale3D(Scale);
		MakePlayerMat(LimbMesh, Col);
	};
	InitLimb(LeftLegMesh, FVector(0.f, -11.f, 44.f), FVector(0.16f, 0.16f, 0.86f), FLinearColor(0.08f, 0.12f, 0.20f, 1.f));
	InitLimb(RightLegMesh, FVector(0.f, 11.f, 44.f), FVector(0.16f, 0.16f, 0.86f), FLinearColor(0.08f, 0.12f, 0.20f, 1.f));
	InitLimb(LeftArmMesh, FVector(0.f, -29.f, 118.f), FVector(0.12f, 0.12f, 0.58f), TrimColor);
	InitLimb(RightArmMesh, FVector(0.f, 29.f, 118.f), FVector(0.12f, 0.12f, 0.58f), HoodieColor);
}

void ACartelCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
	if (!PlayerInputComponent) return;

	PlayerInputComponent->BindAxis(TEXT("MoveForward"), this, &ACartelCharacter::MoveForward);
	PlayerInputComponent->BindAxis(TEXT("MoveRight"), this, &ACartelCharacter::MoveRight);
	PlayerInputComponent->BindAxis(TEXT("Turn"), this, &ACartelCharacter::Turn);
	PlayerInputComponent->BindAxis(TEXT("LookUp"), this, &ACartelCharacter::LookUp);

	PlayerInputComponent->BindKey(EKeys::SpaceBar, IE_Pressed, this, &ACharacter::Jump);
	PlayerInputComponent->BindKey(EKeys::SpaceBar, IE_Released, this, &ACharacter::StopJumping);
	PlayerInputComponent->BindKey(EKeys::LeftShift, IE_Pressed, this, &ACartelCharacter::StartSprint);
	PlayerInputComponent->BindKey(EKeys::LeftShift, IE_Released, this, &ACartelCharacter::StopSprint);
	PlayerInputComponent->BindKey(EKeys::C, IE_Pressed, this, &ACartelCharacter::ToggleCrouchMode);
	PlayerInputComponent->BindKey(EKeys::E, IE_Pressed, this, &ACartelCharacter::HandleInteract);
	PlayerInputComponent->BindKey(EKeys::F, IE_Pressed, this, &ACartelCharacter::ToggleDriveCar);
	PlayerInputComponent->BindKey(EKeys::V, IE_Pressed, this, &ACartelCharacter::ToggleCameraMode);
}

void ACartelCharacter::MoveForward(float Value)
{
	if (bDrivingCar)
	{
		DriveThrottle = Value;
		return;
	}
	if (bHiddenInSpot && FMath::Abs(Value) > 0.25f)
	{
		SetHiddenInSpot(false);
	}
	if (Controller && FMath::Abs(Value) > 0.01f)
	{
		const FRotator YawRot(0.f, Controller->GetControlRotation().Yaw, 0.f);
		const FVector Dir = FRotationMatrix(YawRot).GetUnitAxis(EAxis::X);
		AddMovementInput(Dir, Value);
	}
}

void ACartelCharacter::MoveRight(float Value)
{
	if (bDrivingCar)
	{
		DriveSteer = Value;
		return;
	}
	if (Controller && FMath::Abs(Value) > 0.01f)
	{
		const FRotator YawRot(0.f, Controller->GetControlRotation().Yaw, 0.f);
		const FVector Dir = FRotationMatrix(YawRot).GetUnitAxis(EAxis::Y);
		AddMovementInput(Dir, Value);
	}
}

void ACartelCharacter::Turn(float Value)
{
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
		{
			if (Sub->IsAnyDrawerOpen()) return;
		}
	}
	AddControllerYawInput(Value);
}

void ACartelCharacter::LookUp(float Value)
{
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
		{
			if (Sub->IsAnyDrawerOpen()) return;
		}
	}
	AddControllerPitchInput(Value);
}

void ACartelCharacter::StartSprint()
{
	bSprinting = true;
	bCrouchingMode = false;
	GetCharacterMovement()->MaxWalkSpeed = 540.f * SprintBonusMultiplier;
}

void ACartelCharacter::StopSprint()
{
	bSprinting = false;
	GetCharacterMovement()->MaxWalkSpeed = bCrouchingMode ? 175.f : 340.f;
}

void ACartelCharacter::ToggleCrouchMode()
{
	bCrouchingMode = !bCrouchingMode;
	GetCharacterMovement()->MaxWalkSpeed = bCrouchingMode ? 175.f : (bSprinting ? 540.f * SprintBonusMultiplier : 340.f);
	ApplyCameraState();
}

void ACartelCharacter::SetSprintBonusMultiplier(float Mult)
{
	SprintBonusMultiplier = FMath::Clamp(Mult, 1.0f, 1.75f);
	if (bSprinting)
	{
		GetCharacterMovement()->MaxWalkSpeed = 540.f * SprintBonusMultiplier;
	}
}

void ACartelCharacter::ToggleCameraMode()
{
	bFirstPerson = !bFirstPerson;
	ApplyCameraState();
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
		{
			Sub->PushToast(
				bFirstPerson ? TEXT("1st-Person View") : TEXT("3rd-Person View"),
				TEXT("Press V anytime to toggle between 1st-Person and 3rd-Person camera."),
				ECartelToastTone::Info,
				2.5);
		}
	}
}

void ACartelCharacter::SetHiddenInSpot(bool bInHidden)
{
	bHiddenInSpot = bInHidden;
	if (bHiddenInSpot)
	{
		bSprinting = false;
		bCrouchingMode = true;
	}
	ApplyCameraState();
}

void ACartelCharacter::ToggleDriveCar()
{
	if (bDrivingCar)
	{
		bDrivingCar = false;
		DriveThrottle = 0.f;
		DriveSteer = 0.f;
		FString ExitedLabel = TEXT("Vehicle");
		if (ActiveCar.IsValid())
		{
			ExitedLabel = ActiveCar->GetVehicleLabel();
			ActiveCar->SetDriverOccupied(false);
			const FVector ExitLoc = ActiveCar->GetActorLocation() + ActiveCar->GetActorRightVector() * -165.f + FVector(0.f, 0.f, 96.f);
			SetActorLocation(ExitLoc);
		}
		ActiveCar.Reset();
		SetActorEnableCollision(true);
		ApplyCameraState();
		if (UGameInstance* GI = GetGameInstance())
		{
			if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
			{
				Sub->PushToast(
					FString::Printf(TEXT("Exited %s"), *ExitedLabel),
					TEXT("On foot — press [F] near any vehicle to drive."),
					ECartelToastTone::Info,
					2.5);
			}
		}
		return;
	}

	if (UWorld* World = GetWorld())
	{
		TArray<AActor*> Cars;
		UGameplayStatics::GetAllActorsOfClass(World, ACartelVehicle::StaticClass(), Cars);
		for (AActor* A : Cars)
		{
			if (ACartelVehicle* Car = Cast<ACartelVehicle>(A))
			{
				if (FVector::Dist(GetActorLocation(), Car->GetActorLocation()) < 360.f)
				{
					bHiddenInSpot = false;
					bDrivingCar = true;
					ActiveCar = Car;
					Car->SetDriverOccupied(true);
					SetActorEnableCollision(false);
					ApplyCameraState();
					if (UGameInstance* GI = GetGameInstance())
					{
						if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
						{
							Sub->PushToast(
								FString::Printf(TEXT("Driving %s"), *Car->GetVehicleLabel()),
								TEXT("WASD to drive across the city. Press [F] to exit."),
								ECartelToastTone::Success,
								3.0);
						}
					}
					return;
				}
			}
		}
	}
}

void ACartelCharacter::ApplyCameraState()
{
	if (!CameraBoom || !BodyPivot) return;
	USkeletalMeshComponent* SkComp = GetMesh();
	auto SetCrowdVisible = [&](bool bVis) {
		if (SkComp) SkComp->SetVisibility(bVis, false);
		for (TObjectPtr<USkeletalMeshComponent>& Part : CrowdParts)
		{
			if (Part) Part->SetVisibility(bVis, false);
		}
	};

	if (bDrivingCar)
	{
		CameraBoom->TargetArmLength = 640.f;
		CameraBoom->SocketOffset = FVector(0.f, 0.f, 155.f);
		bUseControllerRotationYaw = false;
		BodyPivot->SetVisibility(false, true);
		SetCrowdVisible(false);
	}
	else if (bFirstPerson || bHiddenInSpot)
	{
		CameraBoom->TargetArmLength = 0.f;
		CameraBoom->SocketOffset = FVector(18.f, 0.f, (bCrouchingMode || bHiddenInSpot) ? 26.f : 64.f);
		bUseControllerRotationYaw = true;
		GetCharacterMovement()->bOrientRotationToMovement = false;
		BodyPivot->SetVisibility(false, true);
		SetCrowdVisible(false);
	}
	else
	{
		CameraBoom->TargetArmLength = 310.f;
		CameraBoom->SocketOffset = FVector(0.f, 55.f, bCrouchingMode ? 28.f : 52.f);
		bUseControllerRotationYaw = false;
		GetCharacterMovement()->bOrientRotationToMovement = true;
		BodyPivot->SetVisibility(!bUsingSkeletalMesh, true);
		SetCrowdVisible(bUsingSkeletalMesh);
	}
}

bool ACartelCharacter::IsInsideApartment() const
{
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
		{
			return Sub->IsPointInsideSafeZone(GetActorLocation(), true);
		}
	}
	const FVector Loc = GetActorLocation();
	return Loc.X >= -2950.f && Loc.X <= -1850.f && Loc.Y >= -620.f && Loc.Y <= 620.f;
}

void ACartelCharacter::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);

	if (bDrivingCar && ActiveCar.IsValid())
	{
		ActiveCar->ApplyDriveInput(DriveThrottle, DriveSteer, DeltaTime);
		SetActorLocation(ActiveCar->GetActorLocation() + FVector(0.f, 0.f, 92.f));
		SetActorRotation(ActiveCar->GetActorRotation());
		CurrentInteractPrompt = ActiveCar->GetPromptText();
		return;
	}

	// Procedural walk / crouch animation on player body
	const float Speed = GetVelocity().Size2D();
	const bool bMoving = Speed > 12.f;
	WalkPhase += DeltaTime * (bMoving ? (Speed / 38.f) : 2.0);

	if (bUsingSkeletalMesh)
	{
		FCartelRealAssets::UpdateCrowdLocomotionAnim(GetMesh(), IdleAnim, WalkAnim, RunAnim, ActiveAnim, Speed);
	}
	else if (BodyPivot)
	{
		const float CrouchDrop = bCrouchingMode ? -28.f : 0.f;
		const float Bob = FMath::Sin(WalkPhase * (bMoving ? 2.0 : 1.0)) * (bMoving ? 4.f : 1.f);
		BodyPivot->SetRelativeLocation(FVector(0.f, 0.f, -88.f + CrouchDrop + Bob));
		const float LegSwing = bMoving ? FMath::Sin(WalkPhase) * 34.f : 0.f;
		if (LeftLegMesh) LeftLegMesh->SetRelativeRotation(FRotator(LegSwing, 0.f, 0.f));
		if (RightLegMesh) RightLegMesh->SetRelativeRotation(FRotator(-LegSwing, 0.f, 0.f));
		if (LeftArmMesh) LeftArmMesh->SetRelativeRotation(FRotator(-LegSwing * 0.85f, 0.f, 0.f));
		if (RightArmMesh) RightArmMesh->SetRelativeRotation(FRotator(LegSwing * 0.85f, 0.f, 0.f));
	}

	RefreshInteractTarget();
}

void ACartelCharacter::RefreshInteractTarget()
{
	CurrentInteractActor.Reset();
	CurrentInteractPrompt.Reset();

	UWorld* World = GetWorld();
	UGameInstance* GI = GetGameInstance();
	UCartelGameSubsystem* Sub = GI ? GI->GetSubsystem<UCartelGameSubsystem>() : nullptr;
	if (!World || !Sub) return;

	const FVector MyLoc = GetActorLocation();
	float BestDist = 270.f;

	TArray<AActor*> Stations;
	UGameplayStatics::GetAllActorsOfClass(World, ACartelStation::StaticClass(), Stations);
	for (AActor* A : Stations)
	{
		if (!A || A->IsHidden()) continue;
		const float D = FVector::Dist(MyLoc, A->GetActorLocation());
		if (D < BestDist)
		{
			BestDist = D;
			CurrentInteractActor = A;
			CurrentInteractPrompt = Cast<ACartelStation>(A)->GetPromptText(Sub);
		}
	}

	TArray<AActor*> Npcs;
	UGameplayStatics::GetAllActorsOfClass(World, ACartelNPC::StaticClass(), Npcs);
	for (AActor* A : Npcs)
	{
		if (!A || A->IsHidden()) continue;
		const float D = FVector::Dist(MyLoc, A->GetActorLocation());
		if (D < BestDist)
		{
			BestDist = D;
			CurrentInteractActor = A;
			CurrentInteractPrompt = Cast<ACartelNPC>(A)->GetPromptText(Sub);
		}
	}

	TArray<AActor*> Cars;
	UGameplayStatics::GetAllActorsOfClass(World, ACartelVehicle::StaticClass(), Cars);
	for (AActor* A : Cars)
	{
		if (!A) continue;
		const float D = FVector::Dist(MyLoc, A->GetActorLocation());
		if (D < 320.f && D < BestDist + 60.f)
		{
			BestDist = D;
			CurrentInteractActor = A;
			CurrentInteractPrompt = Cast<ACartelVehicle>(A)->GetPromptText();
		}
	}
}

void ACartelCharacter::HandleInteract()
{
	UGameInstance* GI = GetGameInstance();
	UCartelGameSubsystem* Sub = GI ? GI->GetSubsystem<UCartelGameSubsystem>() : nullptr;
	AActor* Target = CurrentInteractActor.Get();
	if (!Sub || !Target) return;

	if (ACartelStation* Station = Cast<ACartelStation>(Target))
	{
		Sub->InteractWithStation(Station);
	}
	else if (ACartelNPC* Npc = Cast<ACartelNPC>(Target))
	{
		Sub->InteractWithNpc(Npc);
	}
	else if (Cast<ACartelVehicle>(Target))
	{
		ToggleDriveCar();
	}
}
