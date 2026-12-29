#include "CartelEntities.h"
#include "CartelCharacter.h"
#include "CartelGameSubsystem.h"

#include "Components/CapsuleComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/GameInstance.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "UObject/ConstructorHelpers.h"

static UStaticMesh* LoadBasicShape(const TCHAR* Path)
{
	return LoadObject<UStaticMesh>(nullptr, Path);
}

static UMaterialInstanceDynamic* MakeSolidDynamicMat(UPrimitiveComponent* Comp, const FLinearColor& Color, float Roughness = 0.55f, float Metallic = 0.05f)
{
	if (!Comp) return nullptr;
	UMaterialInterface* BaseMat = LoadObject<UMaterialInterface>(nullptr, TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	if (!BaseMat) return nullptr;
	UMaterialInstanceDynamic* MID = UMaterialInstanceDynamic::Create(BaseMat, Comp);
	if (MID)
	{
		MID->SetVectorParameterValue(TEXT("Color"), Color);
		MID->SetScalarParameterValue(TEXT("Roughness"), Roughness);
		MID->SetScalarParameterValue(TEXT("Metallic"), Metallic);
		Comp->SetMaterial(0, MID);
	}
	return MID;
}

// ============================================================================
// ACartelStation
// ============================================================================

ACartelStation::ACartelStation()
{
	PrimaryActorTick.bCanEverTick = true;

	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	SetRootComponent(Root);

	BaseMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("BaseMesh"));
	BaseMesh->SetupAttachment(Root);
	BaseMesh->SetCollisionProfileName(TEXT("BlockAll"));

	AccentMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("AccentMesh"));
	AccentMesh->SetupAttachment(Root);
	AccentMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	BeaconLight = CreateDefaultSubobject<UPointLightComponent>(TEXT("BeaconLight"));
	BeaconLight->SetupAttachment(Root);
	BeaconLight->SetRelativeLocation(FVector(0.f, 0.f, 125.f));
	BeaconLight->SetAttenuationRadius(320.f);
	BeaconLight->SetIntensity(650.f);
}

void ACartelStation::BeginPlay()
{
	Super::BeginPlay();
	BuildVisuals();
}

void ACartelStation::ConfigureStation(ECartelStationKind InKind, const FString& InLabel)
{
	StationKind = InKind;
	DisplayLabel = InLabel;
	BuildVisuals();
}

void ACartelStation::BuildVisuals()
{
	UStaticMesh* Cube = LoadBasicShape(TEXT("/Engine/BasicShapes/Cube.Cube"));
	UStaticMesh* Cyl = LoadBasicShape(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	if (!BaseMesh || !AccentMesh) return;

	FLinearColor BaseColor(0.30f, 0.25f, 0.20f, 1.f);
	FLinearColor AccentColor(0.18f, 0.85f, 0.45f, 1.f);
	FVector BaseScale(1.4f, 0.8f, 0.85f);
	FVector BaseLoc(0.f, 0.f, 42.f);
	FVector AccentScale(0.32f, 0.32f, 0.14f);
	FVector AccentLoc(0.f, 0.f, 92.f);
	FLinearColor LightColor(0.25f, 0.90f, 0.50f, 1.f);
	float LightIntensity = 550.f;

	BaseMesh->SetStaticMesh(Cube);
	AccentMesh->SetStaticMesh(Cube);

	switch (StationKind)
	{
	case ECartelStationKind::PackingTable:
		BaseColor = FLinearColor(0.28f, 0.19f, 0.12f, 1.f);
		AccentColor = FLinearColor(0.16f, 0.86f, 0.42f, 1.f);
		BaseScale = FVector(1.8f, 0.9f, 0.85f);
		LightColor = FLinearColor(0.20f, 0.95f, 0.48f, 1.f);
		break;
	case ECartelStationKind::DeadDrop:
		BaseColor = FLinearColor(0.10f, 0.22f, 0.16f, 1.f);
		AccentColor = FLinearColor(0.95f, 0.68f, 0.12f, 1.f);
		BaseScale = FVector(1.3f, 0.9f, 1.0f);
		BaseLoc = FVector(0.f, 0.f, 50.f);
		AccentLoc = FVector(0.f, 0.f, 108.f);
		LightColor = FLinearColor(0.98f, 0.72f, 0.14f, 1.f);
		break;
	case ECartelStationKind::StreetExchange:
		BaseColor = FLinearColor(0.22f, 0.22f, 0.26f, 1.f);
		AccentColor = FLinearColor(0.96f, 0.64f, 0.08f, 1.f);
		BaseScale = FVector(1.1f, 0.7f, 1.05f);
		BaseLoc = FVector(0.f, 0.f, 52.f);
		AccentLoc = FVector(0.f, 0.f, 114.f);
		LightColor = FLinearColor(0.96f, 0.68f, 0.14f, 1.f);
		break;
	case ECartelStationKind::LaundromatCounter:
		BaseColor = FLinearColor(0.16f, 0.34f, 0.46f, 1.f);
		AccentColor = FLinearColor(0.25f, 0.78f, 0.98f, 1.f);
		BaseScale = FVector(1.9f, 0.85f, 0.95f);
		BaseLoc = FVector(0.f, 0.f, 47.f);
		AccentLoc = FVector(0.f, 0.f, 102.f);
		LightColor = FLinearColor(0.25f, 0.80f, 1.0f, 1.f);
		break;
	case ECartelStationKind::LaundromatBuySign:
		BaseMesh->SetStaticMesh(Cyl ? Cyl : Cube);
		BaseColor = FLinearColor(0.18f, 0.20f, 0.24f, 1.f);
		AccentColor = FLinearColor(0.98f, 0.75f, 0.16f, 1.f);
		BaseScale = FVector(0.22f, 0.22f, 1.4f);
		BaseLoc = FVector(0.f, 0.f, 70.f);
		AccentScale = FVector(0.75f, 0.12f, 0.45f);
		AccentLoc = FVector(0.f, 0.f, 145.f);
		LightColor = FLinearColor(1.0f, 0.78f, 0.22f, 1.f);
		break;
	case ECartelStationKind::ApartmentBed:
		BaseColor = FLinearColor(0.19f, 0.25f, 0.38f, 1.f);
		AccentColor = FLinearColor(0.55f, 0.72f, 0.98f, 1.f);
		BaseScale = FVector(2.0f, 1.3f, 0.55f);
		BaseLoc = FVector(0.f, 0.f, 27.f);
		AccentScale = FVector(0.7f, 1.15f, 0.18f);
		AccentLoc = FVector(-0.55f, 0.f, 58.f);
		LightColor = FLinearColor(0.45f, 0.68f, 1.0f, 1.f);
		LightIntensity = 380.f;
		break;
	case ECartelStationKind::CashPallet:
		BaseColor = FLinearColor(0.32f, 0.24f, 0.14f, 1.f);
		AccentColor = FLinearColor(0.14f, 0.64f, 0.24f, 1.f);
		BaseScale = FVector(1.2f, 0.9f, 0.18f);
		BaseLoc = FVector(0.f, 0.f, 9.f);
		AccentScale = FVector(0.95f, 0.68f, 0.42f);
		AccentLoc = FVector(0.f, 0.f, 38.f);
		LightColor = FLinearColor(0.18f, 0.88f, 0.34f, 1.f);
		LightIntensity = 320.f;
		break;
	}

	BaseMesh->SetRelativeLocation(BaseLoc);
	BaseMesh->SetRelativeScale3D(BaseScale);
	MakeSolidDynamicMat(BaseMesh, BaseColor, 0.48f, 0.10f);

	AccentMesh->SetRelativeLocation(AccentLoc);
	AccentMesh->SetRelativeScale3D(AccentScale);
	MakeSolidDynamicMat(AccentMesh, AccentColor, 0.30f, 0.15f);

	if (BeaconLight)
	{
		BeaconLight->SetLightColor(LightColor);
		BeaconLight->SetIntensity(LightIntensity);
	}
}

void ACartelStation::SetStationHidden(bool bInHidden)
{
	SetActorHiddenInGame(bInHidden);
	SetActorEnableCollision(!bInHidden);
}

void ACartelStation::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);
	if (IsHidden() || !AccentMesh) return;
	PulseAccum += DeltaTime;
	if (StationKind != ECartelStationKind::ApartmentBed && StationKind != ECartelStationKind::CashPallet)
	{
		FRotator Rot = AccentMesh->GetRelativeRotation();
		Rot.Yaw += DeltaTime * 38.f;
		AccentMesh->SetRelativeRotation(Rot);
	}
}

FString ACartelStation::GetPromptText(UCartelGameSubsystem* Sub) const
{
	if (!Sub) return TEXT("");
	const FCartelGameState& St = Sub->GetState();
	switch (StationKind)
	{
	case ECartelStationKind::PackingTable:
		return St.RawUnits > 0
			? FString::Printf(TEXT("[E] Pack Stash (1 Raw -> 1 Bag | Raw: %d, Bags: %d)"), St.RawUnits, St.BaggedUnits)
			: TEXT("Packing Table — Out of Raw! Order at Alley Dead Drop (Tab)");
	case ECartelStationKind::DeadDrop:
		return St.DeadDropReadyUnits > 0
			? FString::Printf(TEXT("[E] Pick Up Dead Drop (+%d Raw waiting)"), St.DeadDropReadyUnits)
			: TEXT("Alley Dead Drop — Empty (order more in Burner Phone [Tab])");
	case ECartelStationKind::StreetExchange:
		return FString::Printf(TEXT("[E] Street Wash ($500 Dirty -> $350 Clean | 30%% fee)"));
	case ECartelStationKind::LaundromatCounter:
		return St.bOwnsLaundromat
			? FString::Printf(TEXT("[E] Laundromat Wash ($1,000 Dirty -> $880 Clean | 12%% fee)"))
			: TEXT("[E] Buy Downtown Laundromat ($5,000 Clean Cash)");
	case ECartelStationKind::LaundromatBuySign:
		return St.bOwnsLaundromat
			? TEXT("Downtown Laundromat (OWNED — 12%% wash rate)")
			: TEXT("[E] Buy Downtown Laundromat ($5,000 Clean Cash)");
	case ECartelStationKind::ApartmentBed:
		return FString::Printf(TEXT("[E] Sleep -> Day %d (Cool Heat, Auto-Wash, Save)"), St.Day + 1);
	case ECartelStationKind::CashPallet:
		return FString::Printf(TEXT("Cash Stash (%s Dirty | Visible in owned hubs & houses)"), *UCartelGameSubsystem::FormatMoney(St.CashDirty));
	default:
		return DisplayLabel;
	}
}

// ============================================================================
// ACartelNPC
// ============================================================================

ACartelNPC::ACartelNPC()
{
	PrimaryActorTick.bCanEverTick = true;
	AutoPossessAI = EAutoPossessAI::PlacedInWorldOrSpawned;

	GetCapsuleComponent()->InitCapsuleSize(34.f, 88.f);
	GetCharacterMovement()->MaxWalkSpeed = 165.f;
	GetCharacterMovement()->bOrientRotationToMovement = true;
	GetCharacterMovement()->RotationRate = FRotator(0.f, 360.f, 0.f);

	BodyPivot = CreateDefaultSubobject<USceneComponent>(TEXT("BodyPivot"));
	BodyPivot->SetupAttachment(GetCapsuleComponent());
	BodyPivot->SetRelativeLocation(FVector(0.f, 0.f, -88.f));

	TorsoMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("TorsoMesh"));
	TorsoMesh->SetupAttachment(BodyPivot);
	TorsoMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	HeadMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("HeadMesh"));
	HeadMesh->SetupAttachment(BodyPivot);
	HeadMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	HatMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("HatMesh"));
	HatMesh->SetupAttachment(BodyPivot);
	HatMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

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

	PoliceBeacon = CreateDefaultSubobject<UPointLightComponent>(TEXT("PoliceBeacon"));
	PoliceBeacon->SetupAttachment(BodyPivot);
	PoliceBeacon->SetRelativeLocation(FVector(0.f, 0.f, 200.f));
	PoliceBeacon->SetAttenuationRadius(450.f);
	PoliceBeacon->SetIntensity(0.f);
}

void ACartelNPC::BeginPlay()
{
	Super::BeginPlay();
	BuildProceduralBody();
}

void ACartelNPC::ConfigureNpc(ECartelNpcRole InRole, const FString& InName, const TArray<FVector>& InPatrolPoints, int32 InOrderIndex)
{
	Role = InRole;
	NpcName = InName;
	PatrolPoints = InPatrolPoints;
	OrderIndex = InOrderIndex;
	CurrentPatrolIdx = 0;
	bChasingPlayer = false;
	AnimPhase = FMath::FRandRange(0.0, 6.28);

	if (Role == ECartelNpcRole::Police)
	{
		GetCharacterMovement()->MaxWalkSpeed = 195.f;
	}
	else if (Role == ECartelNpcRole::Buyer)
	{
		GetCharacterMovement()->MaxWalkSpeed = 135.f;
	}
	else
	{
		GetCharacterMovement()->MaxWalkSpeed = 150.f;
	}

	BuildProceduralBody();
}

void ACartelNPC::BuildProceduralBody()
{
	UStaticMesh* Cube = LoadBasicShape(TEXT("/Engine/BasicShapes/Cube.Cube"));
	UStaticMesh* Sphere = LoadBasicShape(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	UStaticMesh* Cyl = LoadBasicShape(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));

	FLinearColor ShirtColor(0.20f, 0.56f, 0.34f, 1.f);
	FLinearColor PantsColor(0.12f, 0.14f, 0.18f, 1.f);
	FLinearColor SkinColor(0.76f, 0.58f, 0.45f, 1.f);
	FLinearColor HatColor(0.10f, 0.10f, 0.12f, 1.f);

	if (Role == ECartelNpcRole::Police)
	{
		ShirtColor = FLinearColor(0.08f, 0.16f, 0.38f, 1.f);
		PantsColor = FLinearColor(0.05f, 0.08f, 0.18f, 1.f);
		HatColor = FLinearColor(0.07f, 0.12f, 0.28f, 1.f);
	}
	else if (Role == ECartelNpcRole::Crew)
	{
		ShirtColor = FLinearColor(0.68f, 0.42f, 0.10f, 1.f);
		PantsColor = FLinearColor(0.14f, 0.14f, 0.16f, 1.f);
		HatColor = FLinearColor(0.22f, 0.14f, 0.06f, 1.f);
	}

	if (TorsoMesh && Cube)
	{
		TorsoMesh->SetStaticMesh(Cube);
		TorsoMesh->SetRelativeLocation(FVector(0.f, 0.f, 118.f));
		TorsoMesh->SetRelativeScale3D(FVector(0.32f, 0.48f, 0.62f));
		MakeSolidDynamicMat(TorsoMesh, ShirtColor, 0.65f, 0.05f);
	}
	if (HeadMesh && Sphere)
	{
		HeadMesh->SetStaticMesh(Sphere);
		HeadMesh->SetRelativeLocation(FVector(0.f, 0.f, 162.f));
		HeadMesh->SetRelativeScale3D(FVector(0.27f, 0.27f, 0.29f));
		MakeSolidDynamicMat(HeadMesh, SkinColor, 0.55f, 0.0f);
	}
	if (HatMesh && Cyl)
	{
		HatMesh->SetStaticMesh(Cyl);
		HatMesh->SetRelativeLocation(FVector(0.f, 0.f, 174.f));
		HatMesh->SetRelativeScale3D(Role == ECartelNpcRole::Police ? FVector(0.31f, 0.31f, 0.12f) : FVector(0.28f, 0.28f, 0.07f));
		MakeSolidDynamicMat(HatMesh, HatColor, 0.50f, 0.08f);
	}
	auto SetupLimb = [&](UStaticMeshComponent* LimbMesh, const FVector& Loc, const FVector& Scale, const FLinearColor& Col) {
		if (!LimbMesh || !Cube) return;
		LimbMesh->SetStaticMesh(Cube);
		LimbMesh->SetRelativeLocation(Loc);
		LimbMesh->SetRelativeScale3D(Scale);
		MakeSolidDynamicMat(LimbMesh, Col, 0.60f, 0.02f);
	};
	SetupLimb(LeftLegMesh, FVector(0.f, -12.f, 44.f), FVector(0.18f, 0.18f, 0.86f), PantsColor);
	SetupLimb(RightLegMesh, FVector(0.f, 12.f, 44.f), FVector(0.18f, 0.18f, 0.86f), PantsColor);
	SetupLimb(LeftArmMesh, FVector(0.f, -31.f, 118.f), FVector(0.14f, 0.14f, 0.60f), ShirtColor);
	SetupLimb(RightArmMesh, FVector(0.f, 31.f, 118.f), FVector(0.14f, 0.14f, 0.60f), ShirtColor);
}

void ACartelNPC::TriggerDealAnimation()
{
	WaveTimer = 1.25;
}

void ACartelNPC::ForceStartChase()
{
	if (Role == ECartelNpcRole::Police)
	{
		bChasingPlayer = true;
		GetCharacterMovement()->MaxWalkSpeed = 335.f;
	}
}

void ACartelNPC::ResetToPatrol()
{
	bChasingPlayer = false;
	BustCooldown = 3.0;
	if (Role == ECartelNpcRole::Police)
	{
		GetCharacterMovement()->MaxWalkSpeed = 195.f;
		if (PoliceBeacon) PoliceBeacon->SetIntensity(0.f);
	}
	if (PatrolPoints.Num() > 0)
	{
		SetActorLocation(PatrolPoints[0] + FVector(0.f, 0.f, 92.f));
	}
}

void ACartelNPC::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);

	if (BustCooldown > 0.0) BustCooldown -= DeltaTime;
	if (WaveTimer > 0.0) WaveTimer -= DeltaTime;

	if (Role == ECartelNpcRole::Buyer)
	{
		UpdateBuyerBehavior(DeltaTime);
	}
	else if (Role == ECartelNpcRole::Police)
	{
		UpdatePoliceBehavior(DeltaTime);
	}

	const float Speed = GetVelocity().Size2D();
	UpdateAnimation(DeltaTime, Speed);
}

void ACartelNPC::UpdateBuyerBehavior(float DeltaTime)
{
	if (PatrolPoints.Num() >= 2)
	{
		if (WaitTimer > 0.0)
		{
			WaitTimer -= DeltaTime;
			return;
		}
		const FVector Target = PatrolPoints[CurrentPatrolIdx];
		FVector ToTarget = Target - GetActorLocation();
		ToTarget.Z = 0.f;
		const float Dist = ToTarget.Size();
		if (Dist < 90.f)
		{
			CurrentPatrolIdx = (CurrentPatrolIdx + 1) % PatrolPoints.Num();
			WaitTimer = FMath::FRandRange(2.5, 5.5);
		}
		else
		{
			AddMovementInput(ToTarget.GetSafeNormal(), 0.72f);
		}
	}
}

void ACartelNPC::UpdatePoliceBehavior(float DeltaTime)
{
	UWorld* World = GetWorld();
	if (!World) return;
	UGameInstance* GI = GetGameInstance();
	UCartelGameSubsystem* Sub = GI ? GI->GetSubsystem<UCartelGameSubsystem>() : nullptr;
	ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(World, 0));

	if (Player && Sub && BustCooldown <= 0.0)
	{
		const FVector ToPlayer = Player->GetActorLocation() - GetActorLocation();
		const float Dist = ToPlayer.Size();
		const FCartelGameState& St = Sub->GetState();
		const bool bCurfew = (St.TimeOfDayHours >= 21.0 || St.TimeOfDayHours < 5.0);
		const bool bPlayerInsideSafeZone = Player->IsInsideApartment();
		const float DetectRange = Player->IsCrouchingNow() ? 380.f : (bCurfew ? 950.f : 650.f);
		const bool bCarryingContraband = (St.BaggedUnits > 0 || St.RawUnits > 0 || St.Heat >= 45.0 || bCurfew);

		if (!bPlayerInsideSafeZone && Dist < DetectRange && bCarryingContraband)
		{
			const FVector Fwd = GetActorForwardVector().GetSafeNormal2D();
			const float Dot = FVector::DotProduct(Fwd, ToPlayer.GetSafeNormal2D());
			if (Dot > 0.25f || Dist < 260.f || bChasingPlayer)
			{
				const double Rate = (bCurfew ? 34.0 : 22.0) + (St.Heat * 0.35);
				Sub->AddSuspicion(Rate * DeltaTime);
				if (Sub->GetState().Suspicion >= 100.0 && !bChasingPlayer)
				{
					bChasingPlayer = true;
					GetCharacterMovement()->MaxWalkSpeed = 335.f;
					Sub->PushToast(TEXT("POLICE CHASE!"), TEXT("A patrol officer spotted you! Sprint back inside your Apartment (door) to lose them!"), ECartelToastTone::Error, 5.0);
				}
			}
		}
		else if (!bChasingPlayer)
		{
			Sub->AddSuspicion(-16.0 * DeltaTime);
		}

		if (bChasingPlayer)
		{
			if (bPlayerInsideSafeZone || Dist > 1800.f)
			{
				bChasingPlayer = false;
				GetCharacterMovement()->MaxWalkSpeed = 195.f;
				Sub->AddSuspicion(-100.0);
				Sub->PushToast(TEXT("Escaped Patrol!"), TEXT("You shook the police. Lay low until Heat cools down."), ECartelToastTone::Success, 4.0);
			}
			else if (Dist < 125.f)
			{
				bChasingPlayer = false;
				GetCharacterMovement()->MaxWalkSpeed = 195.f;
				BustCooldown = 5.0;
				Sub->HandlePlayerBusted();
				return;
			}
			else
			{
				FVector Dir = ToPlayer;
				Dir.Z = 0.f;
				AddMovementInput(Dir.GetSafeNormal(), 1.0f);
			}
		}
	}

	if (PoliceBeacon)
	{
		if (bChasingPlayer)
		{
			const bool bRed = FMath::Fmod(AnimPhase * 3.5, 2.0) < 1.0;
			PoliceBeacon->SetLightColor(bRed ? FLinearColor(1.f, 0.1f, 0.1f) : FLinearColor(0.1f, 0.3f, 1.f));
			PoliceBeacon->SetIntensity(2400.f);
		}
		else
		{
			PoliceBeacon->SetIntensity(0.f);
		}
	}

	if (!bChasingPlayer && PatrolPoints.Num() >= 2)
	{
		const FVector Target = PatrolPoints[CurrentPatrolIdx];
		FVector ToTarget = Target - GetActorLocation();
		ToTarget.Z = 0.f;
		if (ToTarget.Size() < 95.f)
		{
			CurrentPatrolIdx = (CurrentPatrolIdx + 1) % PatrolPoints.Num();
		}
		else
		{
			AddMovementInput(ToTarget.GetSafeNormal(), 0.78f);
		}
	}
}

void ACartelNPC::UpdateAnimation(float DeltaTime, float Speed)
{
	if (bUsingSkeletalMesh || !BodyPivot) return;
	const bool bMoving = Speed > 12.f;
	AnimPhase += DeltaTime * (bMoving ? (Speed / 32.f) : 2.1);

	const float LegSwing = bMoving ? FMath::Sin(AnimPhase) * 32.f : 0.f;
	const float ArmSwing = bMoving ? FMath::Sin(AnimPhase) * 28.f : 0.f;
	const float IdleBob = FMath::Sin(AnimPhase * (bMoving ? 2.0 : 1.0)) * (bMoving ? 3.5f : 1.2f);

	BodyPivot->SetRelativeLocation(FVector(0.f, 0.f, -88.f + IdleBob));
	if (LeftLegMesh) LeftLegMesh->SetRelativeRotation(FRotator(LegSwing, 0.f, 0.f));
	if (RightLegMesh) RightLegMesh->SetRelativeRotation(FRotator(-LegSwing, 0.f, 0.f));
	if (LeftArmMesh) LeftArmMesh->SetRelativeRotation(FRotator(-ArmSwing, 0.f, 0.f));
	if (RightArmMesh)
	{
		const float WavePitch = WaveTimer > 0.0 ? -110.f + FMath::Sin(AnimPhase * 5.0) * 18.f : ArmSwing;
		RightArmMesh->SetRelativeRotation(FRotator(WavePitch, 0.f, 0.f));
	}
}

FString ACartelNPC::GetPromptText(UCartelGameSubsystem* Sub) const
{
	if (!Sub) return NpcName;
	if (Role == ECartelNpcRole::Buyer)
	{
		const FCartelGameState& St = Sub->GetState();
		if (OrderIndex >= 0 && St.Orders.IsValidIndex(OrderIndex))
		{
			const FCartelBuyerOrder& O = St.Orders[OrderIndex];
			if (O.bCompleted)
			{
				return FString::Printf(TEXT("%s — Already supplied today!"), *NpcName);
			}
			return FString::Printf(
				TEXT("[E] Deal with %s (%d Bags -> +%s Dirty | You have %d)"),
				*NpcName,
				O.BagsWanted,
				*UCartelGameSubsystem::FormatMoney(O.PayoutDirty),
				St.BaggedUnits);
		}
		return FString::Printf(TEXT("[E] Quick Deal with %s (1 Bag -> +$145 Dirty)"), *NpcName);
	}
	if (Role == ECartelNpcRole::Police)
	{
		return bChasingPlayer ? TEXT("POLICE — RUN TO YOUR APARTMENT!") : TEXT("Patrol Officer — Keep product hidden & watch Curfew!");
	}
	return FString::Printf(TEXT("%s (Crew Lookout — Watching your hub)"), *NpcName);
}
