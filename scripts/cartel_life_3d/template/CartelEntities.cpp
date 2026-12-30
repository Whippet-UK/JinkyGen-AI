#include "CartelEntities.h"
#include "CartelCharacter.h"
#include "CartelGameSubsystem.h"

#include "Animation/AnimInstance.h"
#include "Animation/AnimSequence.h"
#include "AssetRegistry/AssetRegistryModule.h"
#include "AssetRegistry/IAssetRegistry.h"
#include "CollisionQueryParams.h"
#include "Components/CapsuleComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/GameInstance.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Modules/ModuleManager.h"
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
// FCartelRealAssets (CitySampleCrowd modular humans + animations + ground snap)
// ============================================================================

UAnimSequence* FCartelRealAssets::FindCrowdAnim(const TCHAR* NameHint)
{
	if (!NameHint || !*NameHint) return nullptr;
	FAssetRegistryModule& ARModule = FModuleManager::LoadModuleChecked<FAssetRegistryModule>(TEXT("AssetRegistry"));
	IAssetRegistry& AR = ARModule.Get();
	TArray<FAssetData> Assets;
	AR.GetAssetsByPath(FName(TEXT("/Game/CitySampleCrowd/Character/Anims")), Assets, true);
	for (const FAssetData& Data : Assets)
	{
		if (Data.AssetClassPath.GetAssetName() == FName(TEXT("AnimSequence")) &&
			Data.AssetName.ToString().Equals(NameHint, ESearchCase::IgnoreCase))
		{
			return Cast<UAnimSequence>(Data.GetAsset());
		}
	}
	for (const FAssetData& Data : Assets)
	{
		if (Data.AssetClassPath.GetAssetName() == FName(TEXT("AnimSequence")) &&
			Data.AssetName.ToString().Contains(NameHint))
		{
			return Cast<UAnimSequence>(Data.GetAsset());
		}
	}
	return nullptr;
}

void FCartelRealAssets::UpdateCrowdLocomotionAnim(
	USkeletalMeshComponent* MasterMesh,
	UAnimSequence* IdleAnim,
	UAnimSequence* WalkAnim,
	UAnimSequence* RunAnim,
	TObjectPtr<UAnimSequence>& InOutActiveAnim,
	float Speed2D)
{
	if (!MasterMesh) return;
	UAnimSequence* Target = IdleAnim;
	if (Speed2D > 290.f && RunAnim) Target = RunAnim;
	else if (Speed2D > 25.f && WalkAnim) Target = WalkAnim;
	if (!Target) Target = WalkAnim ? WalkAnim : IdleAnim;

	if (Target && Target != InOutActiveAnim.Get())
	{
		MasterMesh->PlayAnimation(Target, true);
		InOutActiveAnim = Target;
	}
}

static void ApplyFabricTintToMesh(USkeletalMeshComponent* MeshComp, const FLinearColor& Tint)
{
	if (!MeshComp || Tint.A <= 0.01f) return;
	const int32 MatCount = MeshComp->GetNumMaterials();
	for (int32 m = 0; m < MatCount; ++m)
	{
		if (UMaterialInstanceDynamic* Mid = MeshComp->CreateAndSetMaterialInstanceDynamic(m))
		{
			TArray<FMaterialParameterInfo> ParamInfos;
			TArray<FGuid> ParamIds;
			Mid->GetAllVectorParameterInfo(ParamInfos, ParamIds);
			bool bTintedAny = false;
			for (const FMaterialParameterInfo& Info : ParamInfos)
			{
				const FString PName = Info.Name.ToString().ToLower();
				if (PName.Contains(TEXT("skin")) || PName.Contains(TEXT("eye")) || PName.Contains(TEXT("hair")) ||
					PName.Contains(TEXT("lip")) || PName.Contains(TEXT("brow")) || PName.Contains(TEXT("teeth")))
				{
					continue;
				}
				if (PName.Contains(TEXT("color")) || PName.Contains(TEXT("tint")) || PName.Contains(TEXT("albedo")) ||
					PName.Contains(TEXT("fabric")) || PName.Contains(TEXT("cloth")) || PName.Contains(TEXT("shirt")) ||
					PName.Contains(TEXT("jacket")) || PName.Contains(TEXT("pants")) || PName.Contains(TEXT("diffuse")) ||
					PName.Contains(TEXT("base")))
				{
					Mid->SetVectorParameterValueByInfo(Info, Tint);
					bTintedAny = true;
				}
			}
			if (!bTintedAny)
			{
				Mid->SetVectorParameterValue(TEXT("Color"), Tint);
				Mid->SetVectorParameterValue(TEXT("BaseColor"), Tint);
				Mid->SetVectorParameterValue(TEXT("TintColor"), Tint);
				Mid->SetVectorParameterValue(TEXT("ShirtColor"), Tint);
				Mid->SetVectorParameterValue(TEXT("JacketColor"), Tint);
			}
		}
	}
}

bool FCartelRealAssets::AssembleCrowdCharacter(
	USkeletalMeshComponent* MasterMesh,
	AActor* Owner,
	TArray<TObjectPtr<USkeletalMeshComponent>>& OutParts,
	const FString& HeadSubfolder,
	const TArray<const TCHAR*>& OutfitMeshPaths,
	const FLinearColor& OptionalTint,
	bool bFemale,
	const FLinearColor& PantsTint)
{
	if (!MasterMesh || !Owner) return false;
	FAssetRegistryModule& ARModule = FModuleManager::LoadModuleChecked<FAssetRegistryModule>(TEXT("AssetRegistry"));
	IAssetRegistry& AR = ARModule.Get();

	USkeletalMesh* BodySk = nullptr;
	bool bUsingFemaleAssets = false;
	FString GenderRoot = TEXT("/Game/CitySampleCrowd/Character/Male");
	TArray<FAssetData> FemaleBodies;
	TArray<FAssetData> FemaleHeads;
	TArray<FAssetData> FemaleTops;
	TArray<FAssetData> FemaleBottoms;
	TArray<FAssetData> FemaleShoes;

	if (bFemale)
	{
		TArray<FAssetData> FAssets;
		AR.GetAssetsByPath(FName(TEXT("/Game/CitySampleCrowd/Character/Female")), FAssets, true);
		for (const FAssetData& Data : FAssets)
		{
			if (Data.AssetClassPath.GetAssetName() != FName(TEXT("SkeletalMesh"))) continue;
			const FString Nm = Data.AssetName.ToString().ToLower();
			const FString Pkg = Data.PackageName.ToString().ToLower();
			if (Nm.Contains(TEXT("body")) && !Nm.Contains(TEXT("head")))
			{
				FemaleBodies.Add(Data);
			}
			else if (Pkg.Contains(TEXT("/f_0")) || Nm.Contains(TEXT("head")) || Nm.Contains(TEXT("face")))
			{
				FemaleHeads.Add(Data);
			}
			else if (Nm.Contains(TEXT("shoe")) || Nm.Contains(TEXT("boot")) || Nm.Contains(TEXT("heel")) || Nm.Contains(TEXT("flat")) || Nm.Contains(TEXT("loafer")) || Nm.Contains(TEXT("sneaker")))
			{
				FemaleShoes.Add(Data);
			}
			else if (Nm.Contains(TEXT("pant")) || Nm.Contains(TEXT("jean")) || Nm.Contains(TEXT("skirt")) || Nm.Contains(TEXT("slack")) || Nm.Contains(TEXT("short")) || Nm.Contains(TEXT("bottom")) || Nm.Contains(TEXT("trouser")))
			{
				FemaleBottoms.Add(Data);
			}
			else if (Nm.Contains(TEXT("shirt")) || Nm.Contains(TEXT("top")) || Nm.Contains(TEXT("blouse")) || Nm.Contains(TEXT("jacket")) || Nm.Contains(TEXT("coat")) || Nm.Contains(TEXT("blazer")) || Nm.Contains(TEXT("sweater")) || Nm.Contains(TEXT("dress")) || Nm.Contains(TEXT("cardigan")) || Nm.Contains(TEXT("turtleneck")))
			{
				FemaleTops.Add(Data);
			}
		}
		if (FemaleBodies.Num() > 0)
		{
			const int32 Seed = FMath::Abs(static_cast<int32>(GetTypeHash(Owner->GetName() + HeadSubfolder)));
			BodySk = Cast<USkeletalMesh>(FemaleBodies[Seed % FemaleBodies.Num()].GetAsset());
			if (BodySk)
			{
				bUsingFemaleAssets = true;
				GenderRoot = TEXT("/Game/CitySampleCrowd/Character/Female");
			}
		}
	}

	if (!BodySk)
	{
		BodySk = LoadObject<USkeletalMesh>(nullptr, TEXT("/Game/CitySampleCrowd/Character/Male/NormalWeight/Meshes/m_tal_nrw_body.m_tal_nrw_body"));
	}
	if (!BodySk) return false;

	// Clear any previous modular parts cleanly
	for (TObjectPtr<USkeletalMeshComponent>& Old : OutParts)
	{
		if (Old) Old->DestroyComponent();
	}
	OutParts.Empty();

	MasterMesh->SetSkeletalMeshAsset(BodySk);
	MasterMesh->SetRelativeLocation(FVector(0.f, 0.f, -88.f));
	MasterMesh->SetRelativeRotation(FRotator(0.f, -90.f, 0.f));
	MasterMesh->SetAnimationMode(EAnimationMode::AnimationSingleNode);
	MasterMesh->SetVisibility(true, false);

	auto AttachFollower = [&](USkeletalMesh* PartMesh, const FString& PartLabel) -> USkeletalMeshComponent* {
		if (!PartMesh) return nullptr;
		USkeletalMeshComponent* Follower = NewObject<USkeletalMeshComponent>(
			Owner,
			MakeUniqueObjectName(Owner, USkeletalMeshComponent::StaticClass(), FName(*PartLabel)));
		if (!Follower) return nullptr;
		Follower->SetupAttachment(MasterMesh);
		Follower->SetSkeletalMeshAsset(PartMesh);
		Follower->SetLeaderPoseComponent(MasterMesh);
		Follower->bUseAttachParentBound = true;
		Follower->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		Follower->RegisterComponent();
		OutParts.Add(Follower);
		return Follower;
	};

	const int32 PickSeed = FMath::Abs(static_cast<int32>(GetTypeHash(HeadSubfolder + Owner->GetName())));

	if (bUsingFemaleAssets)
	{
		if (FemaleHeads.Num() > 0)
		{
			if (USkeletalMesh* FHead = Cast<USkeletalMesh>(FemaleHeads[PickSeed % FemaleHeads.Num()].GetAsset()))
			{
				AttachFollower(FHead, TEXT("CrowdHead_Female"));
			}
		}
		if (FemaleTops.Num() > 0)
		{
			if (USkeletalMesh* FTop = Cast<USkeletalMesh>(FemaleTops[(PickSeed / 3) % FemaleTops.Num()].GetAsset()))
			{
				USkeletalMeshComponent* Comp = AttachFollower(FTop, TEXT("CrowdTop_Female"));
				ApplyFabricTintToMesh(Comp, OptionalTint);
			}
		}
		if (FemaleBottoms.Num() > 0)
		{
			if (USkeletalMesh* FBot = Cast<USkeletalMesh>(FemaleBottoms[(PickSeed / 5) % FemaleBottoms.Num()].GetAsset()))
			{
				USkeletalMeshComponent* Comp = AttachFollower(FBot, TEXT("CrowdBottom_Female"));
				ApplyFabricTintToMesh(Comp, PantsTint);
			}
		}
		if (FemaleShoes.Num() > 0)
		{
			if (USkeletalMesh* FShoe = Cast<USkeletalMesh>(FemaleShoes[(PickSeed / 7) % FemaleShoes.Num()].GetAsset()))
			{
				AttachFollower(FShoe, TEXT("CrowdShoes_Female"));
			}
		}
		return true;
	}

	// Male head assembly (also used as graceful fallback when Female pack is not yet installed)
	if (!HeadSubfolder.IsEmpty())
	{
		const FString HeadPath = FString::Printf(TEXT("%s/%s"), *GenderRoot, *HeadSubfolder);
		TArray<FAssetData> HeadAssets;
		AR.GetAssetsByPath(FName(*HeadPath), HeadAssets, true);
		for (const FAssetData& Data : HeadAssets)
		{
			if (Data.AssetClassPath.GetAssetName() == FName(TEXT("SkeletalMesh")))
			{
				if (USkeletalMesh* HeadSk = Cast<USkeletalMesh>(Data.GetAsset()))
				{
					AttachFollower(HeadSk, FString::Printf(TEXT("CrowdHead_%s"), *HeadSubfolder));
					break;
				}
			}
		}
	}

	// Attach shirt/blazer, pants/belt, shoes with full fabric vector-param tinting on top AND pants
	for (int32 i = 0; i < OutfitMeshPaths.Num(); ++i)
	{
		if (USkeletalMesh* OutfitSk = LoadObject<USkeletalMesh>(nullptr, OutfitMeshPaths[i]))
		{
			USkeletalMeshComponent* Comp = AttachFollower(OutfitSk, FString::Printf(TEXT("CrowdOutfit_%d"), i));
			if (i == 0)
			{
				ApplyFabricTintToMesh(Comp, OptionalTint);
			}
			else if (i == 1)
			{
				ApplyFabricTintToMesh(Comp, PantsTint);
			}
		}
	}

	return true;
}

FVector FCartelRealAssets::SnapPointToGround(UWorld* World, const FVector& Point, float FallbackZ)
{
	if (!World) return FVector(Point.X, Point.Y, FallbackZ);
	FHitResult Hit;
	const FVector Start(Point.X, Point.Y, Point.Z + 260.f);
	const FVector End(Point.X, Point.Y, Point.Z - 600.f);
	FCollisionQueryParams Params(SCENE_QUERY_STAT(CartelGroundSnap), false);
	if (World->LineTraceSingleByChannel(Hit, Start, End, ECC_Visibility, Params) && Hit.bBlockingHit)
	{
		return FVector(Point.X, Point.Y, Hit.ImpactPoint.Z);
	}
	return FVector(Point.X, Point.Y, FallbackZ);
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

	DetailMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("DetailMesh"));
	DetailMesh->SetupAttachment(Root);
	DetailMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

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

	FLinearColor BaseColor(0.28f, 0.24f, 0.20f, 1.f);
	FLinearColor AccentColor(0.95f, 0.72f, 0.16f, 1.f);
	FVector BaseScale(1.4f, 0.8f, 0.85f);
	FVector BaseLoc(0.f, 0.f, 42.f);
	FVector AccentScale(0.32f, 0.32f, 0.32f);
	FVector AccentLoc(0.f, 0.f, 102.f);
	FLinearColor LightColor(0.96f, 0.76f, 0.22f, 1.f);
	float LightIntensity = 580.f;

	FLinearColor DetailColor(0.86f, 0.88f, 0.90f, 1.f);
	FVector DetailScale(0.45f, 0.35f, 0.10f);
	FVector DetailLoc(0.f, 0.f, 88.f);
	float BaseRough = 0.48f;
	float BaseMetal = 0.10f;

	// Upgrade stations directly to sculpted CouchToCartel59 Blender GLB meshes whenever imported in /Game/Models/
	const TCHAR* C2cMeshPath = nullptr;
	FLinearColor C2cLightColor(0.96f, 0.78f, 0.28f, 1.f);
	float C2cLightIntensity = 420.f;
	switch (StationKind)
	{
	case ECartelStationKind::PackingTable:       C2cMeshPath = TEXT("/Game/Models/SM_C2C_ProductCrate.SM_C2C_ProductCrate");     C2cLightColor = FLinearColor(0.95f, 0.82f, 0.56f, 1.f); C2cLightIntensity = 240.f; break;
	case ECartelStationKind::MixingTable:        C2cMeshPath = TEXT("/Game/Models/SM_C2C_TrimBench.SM_C2C_TrimBench");           C2cLightColor = FLinearColor(0.82f, 0.72f, 0.92f, 1.f); C2cLightIntensity = 220.f; break;
	case ECartelStationKind::LaundromatCounter:  C2cMeshPath = TEXT("/Game/Models/SM_C2C_FoldingCounter.SM_C2C_FoldingCounter"); C2cLightColor = FLinearColor(0.25f, 0.80f, 1.0f, 1.f);  C2cLightIntensity = 420.f; break;
	case ECartelStationKind::LaundromatBuySign:  C2cMeshPath = TEXT("/Game/Models/SM_C2C_LaundromatSign.SM_C2C_LaundromatSign"); C2cLightColor = FLinearColor(1.0f, 0.78f, 0.22f, 1.f);  C2cLightIntensity = 520.f; break;
	case ECartelStationKind::GrowHouseRack:      C2cMeshPath = TEXT("/Game/Models/SM_C2C_GrowRack.SM_C2C_GrowRack");             C2cLightColor = FLinearColor(0.72f, 0.32f, 1.0f, 1.f);  C2cLightIntensity = 680.f; break;
	case ECartelStationKind::WarehouseRack:      C2cMeshPath = TEXT("/Game/Models/SM_C2C_PalletRack.SM_C2C_PalletRack");         C2cLightColor = FLinearColor(1.0f, 0.68f, 0.26f, 1.f);  C2cLightIntensity = 600.f; break;
	case ECartelStationKind::VaultDesk:          C2cMeshPath = TEXT("/Game/Models/SM_C2C_VaultDesk.SM_C2C_VaultDesk");           C2cLightColor = FLinearColor(1.0f, 0.86f, 0.32f, 1.f);  C2cLightIntensity = 760.f; break;
	case ECartelStationKind::CashPallet:         C2cMeshPath = TEXT("/Game/Models/SM_C2C_CashPallet.SM_C2C_CashPallet");         C2cLightColor = FLinearColor(0.42f, 0.86f, 0.48f, 1.f); C2cLightIntensity = 180.f; break;
	default: break;
	}
	if (C2cMeshPath)
	{
		if (UStaticMesh* SculptedMesh = LoadObject<UStaticMesh>(nullptr, C2cMeshPath))
		{
			BaseMesh->SetStaticMesh(SculptedMesh);
			BaseMesh->SetRelativeLocation(FVector::ZeroVector);
			BaseMesh->SetRelativeScale3D(FVector(1.f, 1.f, 1.f));
			AccentMesh->SetVisibility(false);
			if (DetailMesh) DetailMesh->SetVisibility(false);
			if (BeaconLight)
			{
				BeaconLight->SetLightColor(C2cLightColor);
				BeaconLight->SetIntensity(C2cLightIntensity);
			}
			return;
		}
	}
	AccentMesh->SetVisibility(true);
	if (DetailMesh) DetailMesh->SetVisibility(true);

	BaseMesh->SetStaticMesh(Cube);
	AccentMesh->SetStaticMesh(Cube);
	if (DetailMesh) DetailMesh->SetStaticMesh(Cube);

	switch (StationKind)
	{
	case ECartelStationKind::PackingTable:
		BaseColor = FLinearColor(0.18f, 0.12f, 0.08f, 1.f);
		AccentColor = FLinearColor(0.12f, 0.36f, 0.22f, 1.f);
		DetailColor = FLinearColor(0.42f, 0.34f, 0.24f, 1.f);
		BaseScale = FVector(1.8f, 0.9f, 0.85f);
		AccentScale = FVector(0.38f, 0.26f, 0.16f);
		AccentLoc = FVector(34.f, 0.f, 92.f);
		DetailScale = FVector(0.46f, 0.36f, 0.10f);
		DetailLoc = FVector(-35.f, 0.f, 89.f);
		BaseRough = 0.68f;
		BaseMetal = 0.04f;
		LightColor = FLinearColor(0.95f, 0.82f, 0.56f, 1.f);
		LightIntensity = 220.f;
		break;
	case ECartelStationKind::MixingTable:
		BaseColor = FLinearColor(0.16f, 0.18f, 0.20f, 1.f);
		AccentColor = FLinearColor(0.34f, 0.26f, 0.42f, 1.f);
		DetailColor = FLinearColor(0.68f, 0.66f, 0.60f, 1.f);
		BaseScale = FVector(1.65f, 0.85f, 0.88f);
		BaseLoc = FVector(0.f, 0.f, 44.f);
		AccentScale = FVector(0.30f, 0.24f, 0.16f);
		AccentLoc = FVector(-32.f, 0.f, 96.f);
		if (DetailMesh && Cyl) DetailMesh->SetStaticMesh(Cyl);
		DetailScale = FVector(0.20f, 0.20f, 0.26f);
		DetailLoc = FVector(36.f, 0.f, 101.f);
		BaseRough = 0.40f;
		BaseMetal = 0.45f;
		LightColor = FLinearColor(0.82f, 0.72f, 0.92f, 1.f);
		LightIntensity = 200.f;
		break;
	case ECartelStationKind::DeadDrop:
		BaseColor = FLinearColor(0.10f, 0.22f, 0.16f, 1.f);
		AccentColor = FLinearColor(0.95f, 0.68f, 0.12f, 1.f);
		DetailColor = FLinearColor(0.14f, 0.16f, 0.18f, 1.f);
		BaseScale = FVector(1.3f, 0.9f, 1.0f);
		BaseLoc = FVector(0.f, 0.f, 50.f);
		AccentLoc = FVector(0.f, 0.f, 114.f);
		DetailScale = FVector(1.36f, 0.94f, 0.14f);
		DetailLoc = FVector(0.f, 0.f, 104.f);
		LightColor = FLinearColor(0.98f, 0.72f, 0.14f, 1.f);
		break;
	case ECartelStationKind::StreetExchange:
		BaseColor = FLinearColor(0.18f, 0.20f, 0.25f, 1.f);
		AccentColor = FLinearColor(0.96f, 0.64f, 0.08f, 1.f);
		DetailColor = FLinearColor(0.20f, 0.68f, 0.96f, 1.f);
		BaseScale = FVector(1.1f, 0.7f, 1.25f);
		BaseLoc = FVector(0.f, 0.f, 62.f);
		AccentLoc = FVector(0.f, 0.f, 138.f);
		DetailScale = FVector(0.68f, 0.08f, 0.42f);
		DetailLoc = FVector(0.f, -38.f, 92.f);
		BaseRough = 0.28f;
		BaseMetal = 0.55f;
		LightColor = FLinearColor(0.96f, 0.68f, 0.14f, 1.f);
		break;
	case ECartelStationKind::LaundromatCounter:
		BaseColor = FLinearColor(0.16f, 0.34f, 0.46f, 1.f);
		AccentColor = FLinearColor(0.25f, 0.78f, 0.98f, 1.f);
		DetailColor = FLinearColor(0.84f, 0.90f, 0.96f, 1.f);
		BaseScale = FVector(1.9f, 0.85f, 0.95f);
		BaseLoc = FVector(0.f, 0.f, 47.f);
		AccentLoc = FVector(0.f, 0.f, 108.f);
		DetailScale = FVector(0.45f, 0.45f, 0.22f);
		DetailLoc = FVector(-48.f, 0.f, 106.f);
		LightColor = FLinearColor(0.25f, 0.80f, 1.0f, 1.f);
		break;
	case ECartelStationKind::LaundromatBuySign:
		BaseMesh->SetStaticMesh(Cyl ? Cyl : Cube);
		BaseColor = FLinearColor(0.18f, 0.20f, 0.24f, 1.f);
		AccentColor = FLinearColor(0.98f, 0.75f, 0.16f, 1.f);
		DetailColor = FLinearColor(0.14f, 0.52f, 0.72f, 1.f);
		BaseScale = FVector(0.20f, 0.20f, 1.4f);
		BaseLoc = FVector(0.f, 0.f, 70.f);
		AccentScale = FVector(0.75f, 0.12f, 0.45f);
		AccentLoc = FVector(0.f, 0.f, 145.f);
		DetailScale = FVector(0.82f, 0.08f, 0.50f);
		DetailLoc = FVector(0.f, 0.f, 145.f);
		LightColor = FLinearColor(1.0f, 0.78f, 0.22f, 1.f);
		break;
	case ECartelStationKind::GrowHouseSign:
		BaseMesh->SetStaticMesh(Cyl ? Cyl : Cube);
		BaseColor = FLinearColor(0.16f, 0.20f, 0.16f, 1.f);
		AccentColor = FLinearColor(0.28f, 0.92f, 0.46f, 1.f);
		DetailColor = FLinearColor(0.10f, 0.42f, 0.22f, 1.f);
		BaseScale = FVector(0.20f, 0.20f, 1.4f);
		BaseLoc = FVector(0.f, 0.f, 70.f);
		AccentScale = FVector(0.80f, 0.12f, 0.46f);
		AccentLoc = FVector(0.f, 0.f, 148.f);
		DetailScale = FVector(0.86f, 0.08f, 0.52f);
		DetailLoc = FVector(0.f, 0.f, 148.f);
		LightColor = FLinearColor(0.32f, 0.95f, 0.50f, 1.f);
		break;
	case ECartelStationKind::GrowHouseRack:
		BaseColor = FLinearColor(0.18f, 0.20f, 0.22f, 1.f);
		AccentColor = FLinearColor(0.14f, 0.56f, 0.22f, 1.f);
		DetailColor = FLinearColor(0.76f, 0.28f, 1.0f, 1.f);
		BaseScale = FVector(1.9f, 0.85f, 0.95f);
		BaseLoc = FVector(0.f, 0.f, 47.f);
		AccentScale = FVector(1.65f, 0.65f, 0.36f);
		AccentLoc = FVector(0.f, 0.f, 108.f);
		DetailScale = FVector(1.82f, 0.16f, 0.10f);
		DetailLoc = FVector(0.f, 0.f, 172.f);
		LightColor = FLinearColor(0.72f, 0.32f, 1.0f, 1.f);
		LightIntensity = 680.f;
		break;
	case ECartelStationKind::WarehouseSign:
		BaseMesh->SetStaticMesh(Cyl ? Cyl : Cube);
		BaseColor = FLinearColor(0.22f, 0.20f, 0.16f, 1.f);
		AccentColor = FLinearColor(0.96f, 0.56f, 0.12f, 1.f);
		DetailColor = FLinearColor(0.32f, 0.24f, 0.12f, 1.f);
		BaseScale = FVector(0.22f, 0.22f, 1.45f);
		BaseLoc = FVector(0.f, 0.f, 72.f);
		AccentScale = FVector(0.84f, 0.12f, 0.48f);
		AccentLoc = FVector(0.f, 0.f, 152.f);
		DetailScale = FVector(0.90f, 0.08f, 0.54f);
		DetailLoc = FVector(0.f, 0.f, 152.f);
		LightColor = FLinearColor(1.0f, 0.62f, 0.18f, 1.f);
		break;
	case ECartelStationKind::WarehouseRack:
		BaseColor = FLinearColor(0.22f, 0.24f, 0.26f, 1.f);
		AccentColor = FLinearColor(0.76f, 0.48f, 0.16f, 1.f);
		DetailColor = FLinearColor(0.42f, 0.30f, 0.18f, 1.f);
		BaseScale = FVector(2.2f, 1.0f, 1.1f);
		BaseLoc = FVector(0.f, 0.f, 55.f);
		AccentScale = FVector(1.8f, 0.72f, 0.52f);
		AccentLoc = FVector(0.f, 0.f, 132.f);
		DetailScale = FVector(1.9f, 0.80f, 0.22f);
		DetailLoc = FVector(0.f, 0.f, 182.f);
		LightColor = FLinearColor(1.0f, 0.68f, 0.26f, 1.f);
		LightIntensity = 620.f;
		break;
	case ECartelStationKind::MansionSign:
		BaseMesh->SetStaticMesh(Cyl ? Cyl : Cube);
		BaseColor = FLinearColor(0.82f, 0.78f, 0.70f, 1.f);
		AccentColor = FLinearColor(0.98f, 0.82f, 0.26f, 1.f);
		DetailColor = FLinearColor(0.16f, 0.14f, 0.12f, 1.f);
		BaseScale = FVector(0.22f, 0.22f, 1.5f);
		BaseLoc = FVector(0.f, 0.f, 75.f);
		AccentScale = FVector(0.92f, 0.12f, 0.52f);
		AccentLoc = FVector(0.f, 0.f, 158.f);
		DetailScale = FVector(0.98f, 0.08f, 0.58f);
		DetailLoc = FVector(0.f, 0.f, 158.f);
		LightColor = FLinearColor(1.0f, 0.86f, 0.34f, 1.f);
		LightIntensity = 720.f;
		break;
	case ECartelStationKind::VaultDesk:
		BaseColor = FLinearColor(0.16f, 0.14f, 0.12f, 1.f);
		AccentColor = FLinearColor(0.98f, 0.82f, 0.24f, 1.f);
		DetailColor = FLinearColor(0.22f, 0.78f, 0.42f, 1.f);
		BaseScale = FVector(2.2f, 1.1f, 0.90f);
		BaseLoc = FVector(0.f, 0.f, 45.f);
		AccentScale = FVector(0.95f, 0.55f, 0.22f);
		AccentLoc = FVector(0.f, 0.f, 102.f);
		DetailScale = FVector(0.45f, 0.32f, 0.18f);
		DetailLoc = FVector(60.f, 0.f, 99.f);
		BaseRough = 0.26f;
		BaseMetal = 0.55f;
		LightColor = FLinearColor(1.0f, 0.86f, 0.32f, 1.f);
		LightIntensity = 780.f;
		break;
	case ECartelStationKind::TurfMarker:
		BaseMesh->SetStaticMesh(Cyl ? Cyl : Cube);
		BaseColor = FLinearColor(0.16f, 0.16f, 0.18f, 1.f);
		AccentColor = FLinearColor(0.92f, 0.18f, 0.18f, 1.f);
		DetailColor = FLinearColor(0.98f, 0.90f, 0.86f, 1.f);
		BaseScale = FVector(0.14f, 0.14f, 2.3f);
		BaseLoc = FVector(0.f, 0.f, 115.f);
		AccentScale = FVector(0.90f, 0.08f, 0.56f);
		AccentLoc = FVector(46.f, 0.f, 198.f);
		DetailScale = FVector(0.42f, 0.42f, 0.10f);
		DetailLoc = FVector(0.f, 0.f, 6.f);
		BaseRough = 0.36f;
		BaseMetal = 0.65f;
		LightColor = FLinearColor(0.98f, 0.24f, 0.24f, 1.f);
		LightIntensity = 620.f;
		break;
	case ECartelStationKind::ApartmentBed:
		BaseColor = FLinearColor(0.14f, 0.10f, 0.07f, 1.f);
		AccentColor = FLinearColor(0.14f, 0.18f, 0.24f, 1.f);
		DetailColor = FLinearColor(0.58f, 0.56f, 0.52f, 1.f);
		BaseScale = FVector(2.0f, 1.3f, 0.48f);
		BaseLoc = FVector(0.f, 0.f, 24.f);
		AccentScale = FVector(1.92f, 1.24f, 0.22f);
		AccentLoc = FVector(0.f, 0.f, 54.f);
		DetailScale = FVector(0.52f, 0.96f, 0.16f);
		DetailLoc = FVector(-64.f, 0.f, 68.f);
		BaseRough = 0.78f;
		BaseMetal = 0.02f;
		LightColor = FLinearColor(0.95f, 0.80f, 0.58f, 1.f);
		LightIntensity = 180.f;
		break;
	case ECartelStationKind::CashPallet:
		BaseColor = FLinearColor(0.20f, 0.14f, 0.09f, 1.f);
		AccentColor = FLinearColor(0.11f, 0.34f, 0.16f, 1.f);
		DetailColor = FLinearColor(0.58f, 0.50f, 0.28f, 1.f);
		BaseScale = FVector(1.2f, 0.9f, 0.16f);
		BaseLoc = FVector(0.f, 0.f, 8.f);
		AccentScale = FVector(0.95f, 0.68f, 0.34f);
		AccentLoc = FVector(0.f, 0.f, 34.f);
		DetailScale = FVector(0.98f, 0.12f, 0.06f);
		DetailLoc = FVector(0.f, 0.f, 50.f);
		BaseRough = 0.82f;
		BaseMetal = 0.02f;
		LightColor = FLinearColor(0.42f, 0.78f, 0.44f, 1.f);
		LightIntensity = 150.f;
		break;
	case ECartelStationKind::HidingSpot:
		BaseColor = FLinearColor(0.11f, 0.22f, 0.14f, 1.f);
		AccentColor = FLinearColor(0.18f, 0.20f, 0.22f, 1.f);
		DetailColor = FLinearColor(0.32f, 0.78f, 0.94f, 1.f);
		BaseScale = FVector(1.9f, 1.1f, 1.18f);
		BaseLoc = FVector(0.f, 0.f, 59.f);
		AccentScale = FVector(1.96f, 1.16f, 0.14f);
		AccentLoc = FVector(0.f, 0.f, 120.f);
		DetailScale = FVector(0.28f, 0.28f, 0.22f);
		DetailLoc = FVector(0.f, 0.f, 134.f);
		BaseRough = 0.65f;
		BaseMetal = 0.35f;
		LightColor = FLinearColor(0.30f, 0.76f, 0.96f, 1.f);
		LightIntensity = 240.f;
		break;
	case ECartelStationKind::ErrandBoard:
		BaseColor = FLinearColor(0.24f, 0.16f, 0.10f, 1.f);
		AccentColor = FLinearColor(0.95f, 0.78f, 0.22f, 1.f);
		DetailColor = FLinearColor(0.88f, 0.90f, 0.92f, 1.f);
		BaseScale = FVector(1.5f, 0.16f, 1.45f);
		BaseLoc = FVector(0.f, 0.f, 108.f);
		AccentScale = FVector(1.36f, 0.20f, 0.20f);
		AccentLoc = FVector(0.f, 0.f, 178.f);
		DetailScale = FVector(0.62f, 0.22f, 0.42f);
		DetailLoc = FVector(-22.f, 0.f, 114.f);
		BaseRough = 0.72f;
		BaseMetal = 0.08f;
		LightColor = FLinearColor(1.0f, 0.80f, 0.26f, 1.f);
		LightIntensity = 360.f;
		break;
	case ECartelStationKind::FastTravelSign:
		BaseMesh->SetStaticMesh(Cyl ? Cyl : Cube);
		BaseColor = FLinearColor(0.14f, 0.18f, 0.24f, 1.f);
		AccentColor = FLinearColor(0.18f, 0.82f, 0.96f, 1.f);
		DetailColor = FLinearColor(0.08f, 0.28f, 0.46f, 1.f);
		BaseScale = FVector(0.20f, 0.20f, 1.65f);
		BaseLoc = FVector(0.f, 0.f, 82.f);
		AccentScale = FVector(0.88f, 0.12f, 0.44f);
		AccentLoc = FVector(0.f, 0.f, 162.f);
		DetailScale = FVector(0.96f, 0.08f, 0.50f);
		DetailLoc = FVector(0.f, 0.f, 162.f);
		BaseRough = 0.35f;
		BaseMetal = 0.60f;
		LightColor = FLinearColor(0.20f, 0.85f, 1.0f, 1.f);
		LightIntensity = 420.f;
		break;
	}

	BaseMesh->SetRelativeLocation(BaseLoc);
	BaseMesh->SetRelativeScale3D(BaseScale);
	MakeSolidDynamicMat(BaseMesh, BaseColor, BaseRough, BaseMetal);

	AccentMesh->SetRelativeLocation(AccentLoc);
	AccentMesh->SetRelativeScale3D(AccentScale);
	MakeSolidDynamicMat(AccentMesh, AccentColor, 0.30f, 0.15f);

	if (DetailMesh)
	{
		DetailMesh->SetRelativeLocation(DetailLoc);
		DetailMesh->SetRelativeScale3D(DetailScale);
		MakeSolidDynamicMat(DetailMesh, DetailColor, 0.34f, 0.12f);
	}

	if (BeaconLight)
	{
		BeaconLight->SetLightColor(LightColor);
		BeaconLight->SetIntensity(LightIntensity);
	}
}

void ACartelStation::UpdateCashStackScale(int32 DirtyCashAmount)
{
	if (StationKind != ECartelStationKind::CashPallet || !AccentMesh) return;
	const float Ratio = FMath::Clamp(static_cast<float>(DirtyCashAmount) / 10000.f, 0.18f, 1.35f);
	const float StackHeight = 0.24f + Ratio * 0.72f;
	AccentMesh->SetRelativeScale3D(FVector(0.95f, 0.68f, StackHeight));
	AccentMesh->SetRelativeLocation(FVector(0.f, 0.f, 18.f + StackHeight * 50.f));
	if (DetailMesh)
	{
		DetailMesh->SetRelativeLocation(FVector(0.f, 0.f, 20.f + StackHeight * 98.f));
	}
}

void ACartelStation::SetTurfCaptured(bool bCaptured)
{
	if (StationKind != ECartelStationKind::TurfMarker) return;
	const FLinearColor BannerCol = bCaptured ? FLinearColor(0.16f, 0.88f, 0.44f, 1.f) : FLinearColor(0.92f, 0.18f, 0.18f, 1.f);
	if (AccentMesh) MakeSolidDynamicMat(AccentMesh, BannerCol, 0.35f, 0.10f);
	if (BeaconLight) BeaconLight->SetLightColor(BannerCol);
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
	if (StationKind == ECartelStationKind::TurfMarker)
	{
		// Subtle slow pulse only on turf beacons; keep furniture/tables completely still and realistic
		PulseAccum += DeltaTime;
		const float Pulse = 520.f + FMath::Sin(PulseAccum * 2.5f) * 140.f;
		if (BeaconLight) BeaconLight->SetIntensity(Pulse);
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
	case ECartelStationKind::MixingTable:
		return (St.RawUnits > 0 && St.CuttingAgent > 0)
			? FString::Printf(TEXT("[E] Mix Batch (1 Raw + 1 Cut -> 2 Raw | Cut: %d, Purity: %d%%)"), St.CuttingAgent, static_cast<int32>(FMath::RoundToInt(St.MixPurity)))
			: TEXT("Mixing Table — Need Raw + Cut Agent (buy Cut in Phone [Tab])");
	case ECartelStationKind::DeadDrop:
		return St.DeadDropReadyUnits > 0
			? FString::Printf(TEXT("[E] Pick Up Dead Drop (+%d Raw waiting)"), St.DeadDropReadyUnits)
			: TEXT("Alley Dead Drop — Empty (order more in Burner Phone [Tab])");
	case ECartelStationKind::StreetExchange:
		return TEXT("[E] Street Wash ($500 Dirty -> $350 Clean | 30% fee)");
	case ECartelStationKind::LaundromatCounter:
		return St.bOwnsLaundromat
			? TEXT("[E] Laundromat Wash ($1,000 Dirty -> $880 Clean | 12% fee)")
			: TEXT("[E] Buy Downtown Laundromat ($5,000 Clean Cash)");
	case ECartelStationKind::LaundromatBuySign:
		return St.bOwnsLaundromat
			? TEXT("Downtown Laundromat (OWNED — 12% wash rate)")
			: TEXT("[E] Buy Downtown Laundromat ($5,000 Clean Cash)");
	case ECartelStationKind::GrowHouseSign:
		return St.bOwnsGrowHouse
			? TEXT("Suburban Grow House (OWNED — +4 Raw/day passive)")
			: TEXT("[E] Buy Grow House ($12,000 Clean Cash | +4 Raw/day)");
	case ECartelStationKind::GrowHouseRack:
		return St.bOwnsGrowHouse
			? TEXT("[E] Inspect Grow Rack (Auto-harvests +4 Raw overnight)")
			: TEXT("Grow Rack — Buy the Grow House first ($12,000 Clean)");
	case ECartelStationKind::WarehouseSign:
		return St.bOwnsWarehouse
			? TEXT("Distribution Warehouse (OWNED — Wholesale + safe hub)")
			: TEXT("[E] Buy Distribution Warehouse ($28,000 Clean | +8 Raw/day & Safe Hub)");
	case ECartelStationKind::WarehouseRack:
		return St.bOwnsWarehouse
			? TEXT("[E] Collect Wholesale Crate (Status & overnight supply hub)")
			: TEXT("Warehouse Rack — Buy the Warehouse first ($28,000 Clean)");
	case ECartelStationKind::MansionSign:
		return St.bOwnsMansion
			? TEXT("Fortified Hillside Mansion (OWNED — 5% wash hub & safe zone)")
			: TEXT("[E] Buy Fortified Mansion ($65,000 Clean | Empire Victory!)");
	case ECartelStationKind::VaultDesk:
		return St.bOwnsMansion
			? TEXT("[E] Inspect Empire Vault (5% wash rate, $5k/day auto-wash)")
			: TEXT("Vault Desk — Buy the Fortified Mansion first ($65,000 Clean)");
	case ECartelStationKind::TurfMarker:
	{
		const bool bAlley = Tags.Contains(FName(TEXT("CL_Turf_Alley")));
		const bool bOwned = bAlley ? St.bTurfAlleyOwned : St.bTurfNorthOwned;
		const FString Name = bAlley ? TEXT("Alley Turf (Redline)") : TEXT("North Block (Iron Jackals)");
		return bOwned
			? FString::Printf(TEXT("%s — CONTROLLED (+$350 Dirty/day tribute)"), *Name)
			: FString::Printf(TEXT("[E] Claim %s ($2,000 Dirty or War in Phone [Tab])"), *Name);
	}
	case ECartelStationKind::ApartmentBed:
		return FString::Printf(TEXT("[E] Sleep -> Day %d (Cool Heat, Harvest, Auto-Wash, Save)"), St.Day + 1);
	case ECartelStationKind::CashPallet:
		return FString::Printf(TEXT("Cash Stash (%s Dirty | Visible in owned hubs & houses)"), *UCartelGameSubsystem::FormatMoney(St.CashDirty));
	case ECartelStationKind::HidingSpot:
		return TEXT("[E] Hide inside Dumpster (evade Police patrols & cool Suspicion)");
	case ECartelStationKind::ErrandBoard:
		return FString::Printf(TEXT("[E] Street Errands Board (%d/3 done today | Low-heat Clean Cash)"), St.ErrandsCompletedToday);
	case ECartelStationKind::FastTravelSign:
		return FString::Printf(TEXT("[E] Fast Travel Signpost (From %s -> City/Warehouses/Mansion/Airport)"), *St.CurrentZoneName);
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

	BeltMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("BeltMesh"));
	BeltMesh->SetupAttachment(BodyPivot);
	BeltMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	PoliceBeacon = CreateDefaultSubobject<UPointLightComponent>(TEXT("PoliceBeacon"));
	PoliceBeacon->SetupAttachment(BodyPivot);
	PoliceBeacon->SetRelativeLocation(FVector(0.f, 0.f, 200.f));
	PoliceBeacon->SetAttenuationRadius(480.f);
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
	else if (Role == ECartelNpcRole::Pedestrian)
	{
		GetCharacterMovement()->MaxWalkSpeed = 128.f;
	}
	else
	{
		GetCharacterMovement()->MaxWalkSpeed = 145.f;
	}

	BuildProceduralBody();
}

void ACartelNPC::BuildProceduralBody()
{
	const uint32 PersonHash = GetTypeHash(CitizenId.IsEmpty() ? NpcName : CitizenId);
	const int32 Hash = FMath::Abs(static_cast<int32>(PersonHash));

	// Auto-load role-specific real skeletal mesh OR pick uniquely from a custom Mixamo/Fab pool in /Game/CartelLife/Characters/
	const TCHAR* RoleMeshPath = TEXT("/Game/CartelLife/Characters/SK_Buyer.SK_Buyer");
	if (Role == ECartelNpcRole::Police) RoleMeshPath = TEXT("/Game/CartelLife/Characters/SK_Police.SK_Police");
	else if (Role == ECartelNpcRole::Crew) RoleMeshPath = TEXT("/Game/CartelLife/Characters/SK_Crew.SK_Crew");
	else if (Role == ECartelNpcRole::Rival) RoleMeshPath = TEXT("/Game/CartelLife/Characters/SK_Rival.SK_Rival");
	else if (Role == ECartelNpcRole::Dealer) RoleMeshPath = TEXT("/Game/CartelLife/Characters/SK_Dealer.SK_Dealer");
	else if (Role == ECartelNpcRole::Pedestrian) RoleMeshPath = TEXT("/Game/CartelLife/Characters/SK_Pedestrian.SK_Pedestrian");

	USkeletalMesh* ChosenCustomMesh = LoadObject<USkeletalMesh>(nullptr, RoleMeshPath);
	// If no exact single-role mesh exists, scan /Game/CartelLife/Characters/ so dropping SK_Ped_01, SK_Ped_02, etc. auto-assigns distinct models!
	if (!ChosenCustomMesh && (Role == ECartelNpcRole::Pedestrian || Role == ECartelNpcRole::Buyer || Role == ECartelNpcRole::Crew))
	{
		FAssetRegistryModule& ARModule = FModuleManager::LoadModuleChecked<FAssetRegistryModule>(TEXT("AssetRegistry"));
		IAssetRegistry& AR = ARModule.Get();
		TArray<FAssetData> CustomAssets;
		AR.GetAssetsByPath(FName(TEXT("/Game/CartelLife/Characters")), CustomAssets, true);
		TArray<FAssetData> Pool;
		for (const FAssetData& Data : CustomAssets)
		{
			if (Data.AssetClassPath.GetAssetName() != FName(TEXT("SkeletalMesh"))) continue;
			const FString AName = Data.AssetName.ToString();
			if (AName == TEXT("SK_Player") || AName == TEXT("SK_Police") || AName == TEXT("SK_Dealer") || AName == TEXT("SK_Rival")) continue;
			if (Role == ECartelNpcRole::Pedestrian && AName.StartsWith(TEXT("SK_Crew"))) continue;
			Pool.Add(Data);
		}
		if (Pool.Num() > 0)
		{
			Pool.Sort([](const FAssetData& A, const FAssetData& B) { return A.AssetName.LexicalLess(B.AssetName); });
			ChosenCustomMesh = Cast<USkeletalMesh>(Pool[Hash % Pool.Num()].GetAsset());
		}
	}
	if (!ChosenCustomMesh)
	{
		const TCHAR* FallbackPaths[] = {
			TEXT("/Game/CartelLife/Characters/SK_NPC.SK_NPC"),
			TEXT("/Game/CartelLife/Characters/SK_Player.SK_Player"),
		};
		for (const TCHAR* MeshPath : FallbackPaths)
		{
			if ((ChosenCustomMesh = LoadObject<USkeletalMesh>(nullptr, MeshPath)) != nullptr) break;
		}
	}
	if (ChosenCustomMesh)
	{
		if (USkeletalMeshComponent* SkComp = GetMesh())
		{
			SkComp->SetSkeletalMeshAsset(ChosenCustomMesh);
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

	bUsingSkeletalMesh = false;
	for (TObjectPtr<USkeletalMeshComponent>& Old : CrowdParts)
	{
		if (Old) Old->DestroyComponent();
	}
	CrowdParts.Empty();

	// Auto-assemble unique CitySampleCrowd human (all heads except player m_004 + varied tops/pants/shoes + fabric tint!)
	FString HeadFolder = TEXT("m_002");
	TArray<const TCHAR*> OutfitPaths;
	FLinearColor FabricTint(0.f, 0.f, 0.f, 0.f);

	const TCHAR* AllTops[] = {
		TEXT("/Game/CitySampleCrowd/Character/Male/NormalWeight/Meshes/m_tal_nrw_buttonOpen.m_tal_nrw_buttonOpen"),
		TEXT("/Game/CitySampleCrowd/Character/Male/NormalWeight/Meshes/m_tal_nrw_crewneck_blazer.m_tal_nrw_crewneck_blazer"),
		TEXT("/Game/CitySampleCrowd/Character/Male/NormalWeight/Meshes/m_tal_nrw_turtleneck_blazer.m_tal_nrw_turtleneck_blazer"),
		TEXT("/Game/CitySampleCrowd/Character/Male/NormalWeight/Meshes/m_tal_nrw_buttonDown_tie_blazer.m_tal_nrw_buttonDown_tie_blazer"),
	};
	const TCHAR* AllPants[] = {
		TEXT("/Game/CitySampleCrowd/Character/Male/NormalWeight/Meshes/m_tal_nrw_jeans_belt.m_tal_nrw_jeans_belt"),
		TEXT("/Game/CitySampleCrowd/Character/Male/NormalWeight/Meshes/m_tal_nrw_slacks_belt.m_tal_nrw_slacks_belt"),
	};
	const TCHAR* AllShoes[] = {
		TEXT("/Game/CitySampleCrowd/Character/Male/NormalWeight/Meshes/m_tal_nrw_loafers.m_tal_nrw_loafers"),
		TEXT("/Game/CitySampleCrowd/Character/Male/NormalWeight/Meshes/m_tal_nrw_oxfords.m_tal_nrw_oxfords"),
	};
	const FLinearColor StreetPalette[] = {
		FLinearColor(0.24f, 0.30f, 0.38f, 1.f), // Slate blue
		FLinearColor(0.32f, 0.26f, 0.22f, 1.f), // Warm brown
		FLinearColor(0.22f, 0.34f, 0.28f, 1.f), // Olive green
		FLinearColor(0.54f, 0.18f, 0.24f, 1.f), // Burgundy
		FLinearColor(0.28f, 0.28f, 0.32f, 1.f), // Charcoal
		FLinearColor(0.58f, 0.48f, 0.36f, 1.f), // Sand khaki
		FLinearColor(0.16f, 0.26f, 0.44f, 1.f), // Navy
		FLinearColor(0.54f, 0.34f, 0.18f, 1.f), // Rust tan
		FLinearColor(0.42f, 0.30f, 0.48f, 1.f), // Muted plum
		FLinearColor(0.20f, 0.42f, 0.44f, 1.f), // Teal slate
		FLinearColor(0.62f, 0.26f, 0.36f, 1.f), // Rose berry
		FLinearColor(0.64f, 0.56f, 0.26f, 1.f), // Ochre mustard
	};
	const FLinearColor PantsPalette[] = {
		FLinearColor(0.10f, 0.12f, 0.16f, 1.f), // Dark denim
		FLinearColor(0.18f, 0.22f, 0.30f, 1.f), // Classic blue jeans
		FLinearColor(0.22f, 0.20f, 0.18f, 1.f), // Charcoal slacks
		FLinearColor(0.36f, 0.30f, 0.22f, 1.f), // Khaki chinos
		FLinearColor(0.14f, 0.16f, 0.14f, 1.f), // Olive cargo
		FLinearColor(0.08f, 0.08f, 0.10f, 1.f), // Jet black
	};
	const TCHAR* PedHeads[] = { TEXT("m_001"), TEXT("m_002"), TEXT("m_003"), TEXT("m_005"), TEXT("m_006") };

	// Detect female characters by name so ~50% of citizens & key contacts load female CitySampleCrowd bodies/outfits!
	const bool bIsFemale =
		NpcName.Contains(TEXT("Nadia")) || NpcName.Contains(TEXT("Elena")) || NpcName.Contains(TEXT("Tina")) ||
		NpcName.Contains(TEXT("Priya")) || NpcName.Contains(TEXT("Sasha")) || NpcName.Contains(TEXT("Maya")) ||
		NpcName.Contains(TEXT("Sofia")) || NpcName.Contains(TEXT("Chloe")) || NpcName.Contains(TEXT("Amara")) ||
		NpcName.Contains(TEXT("Rosa"))  || NpcName.Contains(TEXT("Leila")) || NpcName.Contains(TEXT("Nina"));
	FLinearColor PantsTint = PantsPalette[(Hash / 11) % 6];

	if (Role == ECartelNpcRole::Police)
	{
		HeadFolder = TEXT("m_001");
		OutfitPaths = { AllTops[3], AllPants[1], AllShoes[1] };
		PantsTint = FLinearColor(0.05f, 0.08f, 0.16f, 1.f);
	}
	else if (Role == ECartelNpcRole::Rival)
	{
		HeadFolder = PedHeads[(Hash + 3) % 5];
		OutfitPaths = { AllTops[2], AllPants[Hash % 2], AllShoes[1] };
		FabricTint = FLinearColor(0.56f, 0.14f, 0.14f, 1.f);
		PantsTint = FLinearColor(0.08f, 0.08f, 0.10f, 1.f);
	}
	else if (Role == ECartelNpcRole::Crew)
	{
		HeadFolder = PedHeads[Hash % 5];
		OutfitPaths = { AllTops[(Hash % 2) + 1], AllPants[(Hash / 2) % 2], AllShoes[Hash % 2] };
		FabricTint = FLinearColor(0.14f, 0.42f, 0.26f, 1.f);
	}
	else if (Role == ECartelNpcRole::Dealer || Role == ECartelNpcRole::CorruptCop)
	{
		HeadFolder = (Role == ECartelNpcRole::CorruptCop) ? TEXT("m_005") : TEXT("m_003");
		OutfitPaths = { (Role == ECartelNpcRole::CorruptCop) ? AllTops[3] : AllTops[2], AllPants[0], AllShoes[1] };
		FabricTint = (Role == ECartelNpcRole::CorruptCop) ? FLinearColor(0.10f, 0.16f, 0.28f, 1.f) : FLinearColor(0.28f, 0.20f, 0.14f, 1.f);
	}
	else if (Role == ECartelNpcRole::Pedestrian)
	{
		HeadFolder = PedHeads[Hash % 5];
		int32 TopIdx = Hash % 4;
		int32 PantIdx = (Hash / 3) % 2;
		if (UCartelGameSubsystem* Sub = GetGameInstance() ? GetGameInstance()->GetSubsystem<UCartelGameSubsystem>() : nullptr)
		{
			FCartelCitizenProfile Profile;
			if (Sub->GetCitizenProfileByName(NpcName, Profile))
			{
				if (Profile.WealthTier >= ECartelWealthTier::Wealthy) { TopIdx = 2 + (Hash % 2); PantIdx = 1; }
				else if (Profile.WealthTier <= ECartelWealthTier::Poor) { TopIdx = 0; PantIdx = 0; }
			}
		}
		OutfitPaths = { AllTops[TopIdx], AllPants[PantIdx], AllShoes[(Hash / 7) % 2] };
		FabricTint = StreetPalette[(Hash / 5) % 12];
	}
	else
	{
		HeadFolder = NpcName.Contains(TEXT("Trev")) ? TEXT("m_003") : (NpcName.Contains(TEXT("Nadia")) ? TEXT("m_006") : TEXT("m_002"));
		OutfitPaths = { AllTops[Hash % 3], AllPants[(Hash / 2) % 2], AllShoes[Hash % 2] };
		FabricTint = StreetPalette[Hash % 12];
	}

	if (FCartelRealAssets::AssembleCrowdCharacter(GetMesh(), this, CrowdParts, HeadFolder, OutfitPaths, FabricTint, bIsFemale, PantsTint))
	{
		const float HeightScale = bIsFemale
			? (0.93f + static_cast<float>(Hash % 5) * 0.01f)
			: (0.97f + static_cast<float>(Hash % 7) * 0.013f);
		SetActorScale3D(FVector(HeightScale, HeightScale, HeightScale));
		IdleAnim = FCartelRealAssets::FindCrowdAnim(TEXT("MTN_N_Idle"));
		WalkAnim = FCartelRealAssets::FindCrowdAnim(TEXT("MTN_N_Walk_F"));
		RunAnim = FCartelRealAssets::FindCrowdAnim(TEXT("MTN_N_WalkQuickly_F"));
		ActiveAnim = nullptr;
		FCartelRealAssets::UpdateCrowdLocomotionAnim(GetMesh(), IdleAnim, WalkAnim, RunAnim, ActiveAnim, 0.f);
		bUsingSkeletalMesh = true;
		if (BodyPivot) BodyPivot->SetVisibility(false, true);
		return;
	}

	if (BodyPivot) BodyPivot->SetVisibility(true, true);

	UStaticMesh* Cube = LoadBasicShape(TEXT("/Engine/BasicShapes/Cube.Cube"));
	UStaticMesh* Sphere = LoadBasicShape(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	UStaticMesh* Cyl = LoadBasicShape(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));

	FLinearColor ShirtColor(0.20f, 0.44f, 0.28f, 1.f);
	FLinearColor PantsColor(0.12f, 0.14f, 0.18f, 1.f);
	FLinearColor SkinColor(0.76f, 0.58f, 0.45f, 1.f);
	FLinearColor HatColor(0.10f, 0.10f, 0.12f, 1.f);
	FLinearColor BeltColor(0.14f, 0.10f, 0.08f, 1.f);

	if (Role == ECartelNpcRole::Police)
	{
		ShirtColor = FLinearColor(0.08f, 0.16f, 0.38f, 1.f);
		PantsColor = FLinearColor(0.05f, 0.08f, 0.18f, 1.f);
		HatColor = FLinearColor(0.07f, 0.12f, 0.28f, 1.f);
		BeltColor = FLinearColor(0.86f, 0.72f, 0.20f, 1.f); // Duty belt & badge accent
	}
	else if (Role == ECartelNpcRole::Crew)
	{
		ShirtColor = FLinearColor(0.68f, 0.42f, 0.10f, 1.f);
		PantsColor = FLinearColor(0.14f, 0.14f, 0.16f, 1.f);
		HatColor = FLinearColor(0.22f, 0.14f, 0.06f, 1.f);
	}
	else if (Role == ECartelNpcRole::Rival)
	{
		ShirtColor = FLinearColor(0.62f, 0.12f, 0.12f, 1.f); // Crimson rival gang jacket
		PantsColor = FLinearColor(0.08f, 0.08f, 0.10f, 1.f);
		HatColor = FLinearColor(0.35f, 0.06f, 0.06f, 1.f);
		BeltColor = FLinearColor(0.82f, 0.82f, 0.85f, 1.f);
	}
	else if (NpcName.Contains(TEXT("Nadia")))
	{
		ShirtColor = FLinearColor(0.48f, 0.16f, 0.24f, 1.f); // Burgundy jacket
		SkinColor = FLinearColor(0.68f, 0.48f, 0.36f, 1.f);
		HatColor = FLinearColor(0.18f, 0.12f, 0.10f, 1.f);
	}
	else if (NpcName.Contains(TEXT("Trev")))
	{
		ShirtColor = FLinearColor(0.14f, 0.38f, 0.46f, 1.f); // Teal hoodie
		SkinColor = FLinearColor(0.42f, 0.28f, 0.20f, 1.f);
		HatColor = FLinearColor(0.12f, 0.14f, 0.16f, 1.f);
	}

	UStaticMesh* LimbShape = Cyl ? Cyl : Cube;
	if (TorsoMesh && LimbShape)
	{
		TorsoMesh->SetStaticMesh(LimbShape);
		TorsoMesh->SetRelativeLocation(FVector(0.f, 0.f, 118.f));
		TorsoMesh->SetRelativeScale3D(FVector(0.32f, 0.46f, 0.62f));
		MakeSolidDynamicMat(TorsoMesh, ShirtColor, 0.62f, 0.06f);
	}
	if (BeltMesh && Cube)
	{
		BeltMesh->SetStaticMesh(Cube);
		BeltMesh->SetRelativeLocation(FVector(0.f, 0.f, 92.f));
		BeltMesh->SetRelativeScale3D(FVector(0.34f, 0.46f, 0.08f));
		MakeSolidDynamicMat(BeltMesh, BeltColor, 0.35f, Role == ECartelNpcRole::Police ? 0.65f : 0.12f);
	}
	if (HeadMesh && Sphere)
	{
		HeadMesh->SetStaticMesh(Sphere);
		HeadMesh->SetRelativeLocation(FVector(0.f, 0.f, 162.f));
		HeadMesh->SetRelativeScale3D(FVector(0.26f, 0.26f, 0.29f));
		MakeSolidDynamicMat(HeadMesh, SkinColor, 0.52f, 0.0f);
	}
	if (HatMesh && Cyl)
	{
		HatMesh->SetStaticMesh(Cyl);
		HatMesh->SetRelativeLocation(FVector(0.f, 0.f, 174.f));
		HatMesh->SetRelativeScale3D(Role == ECartelNpcRole::Police ? FVector(0.31f, 0.31f, 0.12f) : FVector(0.28f, 0.28f, 0.07f));
		MakeSolidDynamicMat(HatMesh, HatColor, 0.48f, 0.08f);
	}
	auto SetupLimb = [&](UStaticMeshComponent* LimbMesh, const FVector& Loc, const FVector& Scale, const FLinearColor& Col) {
		if (!LimbMesh || !LimbShape) return;
		LimbMesh->SetStaticMesh(LimbShape);
		LimbMesh->SetRelativeLocation(Loc);
		LimbMesh->SetRelativeScale3D(Scale);
		MakeSolidDynamicMat(LimbMesh, Col, 0.58f, 0.03f);
	};
	SetupLimb(LeftLegMesh, FVector(0.f, -11.f, 44.f), FVector(0.16f, 0.16f, 0.86f), PantsColor);
	SetupLimb(RightLegMesh, FVector(0.f, 11.f, 44.f), FVector(0.16f, 0.16f, 0.86f), PantsColor);
	SetupLimb(LeftArmMesh, FVector(0.f, -29.f, 118.f), FVector(0.12f, 0.12f, 0.58f), ShirtColor);
	SetupLimb(RightArmMesh, FVector(0.f, 29.f, 118.f), FVector(0.12f, 0.12f, 0.58f), ShirtColor);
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

	if (Role == ECartelNpcRole::Buyer || Role == ECartelNpcRole::Pedestrian)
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
		const FVector PlayerLoc = Player->GetActorLocation();
		const bool bHiddenInDumpster = Player->IsHiddenInSpot();
		const int32 Stars = Sub->GetWantedStars();
		const bool bPlayerInsideSafeZone = Sub->IsPointInsideSafeZone(PlayerLoc, false) || (bHiddenInDumpster && Dist > 150.f);
		const float StarDetectBonus = static_cast<float>(Stars) * 75.f;
		const float BaseDetect = (Player->IsDrivingCar() ? 480.f : (Player->IsCrouchingNow() ? 380.f : (bCurfew ? 960.f : 650.f))) + StarDetectBonus;
		const bool bCarryingContraband = (St.BaggedUnits > 0 || St.RawUnits > 0 || Stars >= 2 || bCurfew);

		if (!bPlayerInsideSafeZone && Dist < BaseDetect && bCarryingContraband)
		{
			const FVector Fwd = GetActorForwardVector().GetSafeNormal2D();
			const float Dot = FVector::DotProduct(Fwd, ToPlayer.GetSafeNormal2D());
			if (Dot > 0.25f || Dist < (250.f + Stars * 35.f) || bChasingPlayer)
			{
				const double LookoutMult = (St.bCrewLookoutHired && !St.bCrewLookoutBusted) ? 0.72 : 1.0;
				const double EventMult = St.ActiveEventTitle.Contains(TEXT("Crackdown")) ? 1.20 : 1.0;
				const double StarRateMult = 1.0 + static_cast<double>(Stars) * 0.22;
				const double Rate = ((bCurfew ? 30.0 : 20.0) + (St.Heat * 0.25)) * LookoutMult * EventMult * StarRateMult;
				Sub->AddSuspicion(Rate * DeltaTime);
				if (Sub->GetState().Suspicion >= 100.0 && !bChasingPlayer)
				{
					bChasingPlayer = true;
					GetCharacterMovement()->MaxWalkSpeed = 325.f + static_cast<float>(Stars) * 18.f;
					Sub->PushToast(
						FString::Printf(TEXT("POLICE CHASE! (%s)"), *Sub->GetWantedStarsString()),
						TEXT("Officer Bell spotted you! Sprint inside a Safe Hub, Dumpster, or bribe Sgt. Morales!"),
						ECartelToastTone::Error,
						5.0);
				}
			}
		}
		else if (!bChasingPlayer)
		{
			Sub->AddSuspicion((bHiddenInDumpster ? -48.0 : -16.0) * DeltaTime);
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
			PoliceBeacon->SetIntensity(2600.f);
		}
		else if (Sub && Sub->IsCurfewActive())
		{
			// Subtle warm-white patrol flashlight glow during curfew hours (21:00 - 05:00)
			PoliceBeacon->SetLightColor(FLinearColor(1.0f, 0.94f, 0.78f));
			PoliceBeacon->SetIntensity(950.f);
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
	if (bUsingSkeletalMesh)
	{
		FCartelRealAssets::UpdateCrowdLocomotionAnim(GetMesh(), IdleAnim, WalkAnim, RunAnim, ActiveAnim, Speed);
		return;
	}
	if (!BodyPivot) return;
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
		return bChasingPlayer ? TEXT("POLICE — RUN TO YOUR APARTMENT / HUB!") : TEXT("Patrol Officer — Keep product hidden & watch Curfew!");
	}
	if (Role == ECartelNpcRole::Dealer)
	{
		return FString::Printf(TEXT("[E] %s — Buy 2 Raw Stash ($60 Clean/Dirty)"), *NpcName);
	}
	if (Role == ECartelNpcRole::CorruptCop)
	{
		const int32 Cost = Sub->GetHeatBribeCost();
		return Sub->GetState().Heat > 0.5
			? FString::Printf(TEXT("[E] %s — Wipe %d★ Wanted Heat (%s Clean)"), *NpcName, Sub->GetWantedStars(), *UCartelGameSubsystem::FormatMoney(Cost))
			: FString::Printf(TEXT("[E] %s — Clean Record (Use Phone [Tab] -> Jobs & Ops for Bailouts)"), *NpcName);
	}
	if (Role == ECartelNpcRole::Pedestrian)
	{
		const FCartelGameState& St = Sub->GetState();
		FCartelCitizenProfile Profile;
		if (Sub->GetCitizenProfileByName(NpcName, Profile))
		{
			const FString TierTag = UCartelGameSubsystem::GetWealthTierLabel(Profile.WealthTier);
			if (St.BaggedUnits >= 1)
			{
				return FString::Printf(TEXT("[E] Sell 1 Bag to %s [%s Lv%d %s] (+Dirty | Bags: %d)"), *NpcName, *TierTag, Profile.Level, *Profile.JobTitle, St.BaggedUnits);
			}
			if (Profile.bRobbedToday)
			{
				return FString::Printf(TEXT("%s [%s Lv%d %s] — Already picked clean today!"), *NpcName, *TierTag, Profile.Level, *Profile.JobTitle);
			}
			return FString::Printf(
				TEXT("[E] Rob %s [%s Lv%d %s | $%d-$%d Clean | Prot %d]"),
				*NpcName,
				*TierTag,
				Profile.Level,
				*Profile.JobTitle,
				Profile.MinRobCash,
				Profile.MaxRobCash,
				Profile.Protection);
		}
		if (St.BaggedUnits >= 1)
		{
			return FString::Printf(TEXT("[E] Sell 1 Bag to %s (+Dirty Cash | You have %d)"), *NpcName, St.BaggedUnits);
		}
		return FString::Printf(TEXT("[E] Rob %s ($0-$165 Clean | Risk Heat)"), *NpcName);
	}
	if (Role == ECartelNpcRole::Rival)
	{
		return FString::Printf(TEXT("[E] Fight %s (Stat Clash — Combat %d + Gear)"), *NpcName, Sub->GetState().CombatStat);
	}
	if (!CitizenId.IsEmpty())
	{
		for (const FCartelCitizenProfile& R : Sub->GetState().RecruitedCrew)
		{
			if (R.CitizenId == CitizenId)
			{
				return FString::Printf(TEXT("%s [Plot Guard • Lv%d • Prot %d • Wpn T%d • Loy %d%%]"),
					*R.Name, R.Level, R.Protection, R.WeaponTier, R.Loyalty);
			}
		}
	}
	return FString::Printf(TEXT("%s (Crew Member — Working your empire)"), *NpcName);
}

// ============================================================================
// ACartelVehicle
// ============================================================================

ACartelVehicle::ACartelVehicle()
{
	PrimaryActorTick.bCanEverTick = true;

	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	SetRootComponent(Root);

	ChassisMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("ChassisMesh"));
	ChassisMesh->SetupAttachment(Root);
	ChassisMesh->SetCollisionProfileName(TEXT("BlockAll"));

	CabinMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("CabinMesh"));
	CabinMesh->SetupAttachment(Root);
	CabinMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	LightbarMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("LightbarMesh"));
	LightbarMesh->SetupAttachment(Root);
	LightbarMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	LightbarMesh->SetVisibility(false);

	WheelFL = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("WheelFL"));
	WheelFL->SetupAttachment(Root);
	WheelFL->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	WheelFR = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("WheelFR"));
	WheelFR->SetupAttachment(Root);
	WheelFR->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	WheelRL = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("WheelRL"));
	WheelRL->SetupAttachment(Root);
	WheelRL->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	WheelRR = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("WheelRR"));
	WheelRR->SetupAttachment(Root);
	WheelRR->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	CustomCarMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("CustomCarMesh"));
	CustomCarMesh->SetupAttachment(Root);
	CustomCarMesh->SetCollisionProfileName(TEXT("BlockAll"));
	CustomCarMesh->SetVisibility(false);

	RealCarGlass = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("RealCarGlass"));
	RealCarGlass->SetupAttachment(CustomCarMesh);
	RealCarGlass->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	RealCarGlass->SetVisibility(false);

	RealWheelFL = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("RealWheelFL"));
	RealWheelFL->SetupAttachment(CustomCarMesh);
	RealWheelFL->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	RealWheelFL->SetVisibility(false);

	RealWheelFR = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("RealWheelFR"));
	RealWheelFR->SetupAttachment(CustomCarMesh);
	RealWheelFR->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	RealWheelFR->SetVisibility(false);

	RealWheelRL = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("RealWheelRL"));
	RealWheelRL->SetupAttachment(CustomCarMesh);
	RealWheelRL->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	RealWheelRL->SetVisibility(false);

	RealWheelRR = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("RealWheelRR"));
	RealWheelRR->SetupAttachment(CustomCarMesh);
	RealWheelRR->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	RealWheelRR->SetVisibility(false);

	HeadlightGlow = CreateDefaultSubobject<UPointLightComponent>(TEXT("HeadlightGlow"));
	HeadlightGlow->SetupAttachment(Root);
	HeadlightGlow->SetRelativeLocation(FVector(240.f, 0.f, 65.f));
	HeadlightGlow->SetAttenuationRadius(1350.f);
	HeadlightGlow->SetIntensity(0.f);
	HeadlightGlow->SetLightColor(FLinearColor(1.0f, 0.94f, 0.78f));

	PoliceBeaconRed = CreateDefaultSubobject<UPointLightComponent>(TEXT("PoliceBeaconRed"));
	PoliceBeaconRed->SetupAttachment(Root);
	PoliceBeaconRed->SetRelativeLocation(FVector(0.f, -34.f, 185.f));
	PoliceBeaconRed->SetAttenuationRadius(900.f);
	PoliceBeaconRed->SetIntensity(0.f);
	PoliceBeaconRed->SetCastShadows(false);
	PoliceBeaconRed->SetLightColor(FLinearColor(1.0f, 0.12f, 0.10f));

	PoliceBeaconBlue = CreateDefaultSubobject<UPointLightComponent>(TEXT("PoliceBeaconBlue"));
	PoliceBeaconBlue->SetupAttachment(Root);
	PoliceBeaconBlue->SetRelativeLocation(FVector(0.f, 34.f, 185.f));
	PoliceBeaconBlue->SetAttenuationRadius(900.f);
	PoliceBeaconBlue->SetIntensity(0.f);
	PoliceBeaconBlue->SetCastShadows(false);
	PoliceBeaconBlue->SetLightColor(FLinearColor(0.10f, 0.42f, 1.0f));
}

void ACartelVehicle::BeginPlay()
{
	Super::BeginPlay();
	if (!bVisualsBuilt)
	{
		BuildCarVisuals();
	}
}

void ACartelVehicle::ConfigureVehicle(
	ECartelVehicleKind InKind,
	const FString& InFolderHint,
	const FString& InDisplayLabel,
	const TArray<FVector>& InRoutePoints,
	float InCruiseSpeed)
{
	VehicleKind = InKind;
	FolderHint = InFolderHint;
	DisplayLabel = InDisplayLabel;
	RoutePoints = InRoutePoints;
	CurrentRouteIdx = RoutePoints.Num() > 1 ? 1 : 0;
	CruiseSpeed = InCruiseSpeed;
	bTrafficActive = (RoutePoints.Num() >= 2);
	BuildCarVisuals();
}

void ACartelVehicle::BuildCarVisuals()
{
	bVisualsBuilt = true;
	auto HidePrimitiveCar = [&]() {
		ChassisMesh->SetVisibility(false);
		CabinMesh->SetVisibility(false);
		WheelFL->SetVisibility(false);
		WheelFR->SetVisibility(false);
		WheelRL->SetVisibility(false);
		WheelRR->SetVisibility(false);
	};

	// Police cruiser roof lightbar stays visible regardless of mesh source
	if (LightbarMesh)
	{
		if (VehicleKind == ECartelVehicleKind::PoliceCruiser)
		{
			if (UStaticMesh* Cube = LoadBasicShape(TEXT("/Engine/BasicShapes/Cube.Cube")))
			{
				LightbarMesh->SetStaticMesh(Cube);
				LightbarMesh->SetRelativeLocation(FVector(10.f, 0.f, 166.f));
				LightbarMesh->SetRelativeScale3D(FVector(0.28f, 1.18f, 0.14f));
				MakeSolidDynamicMat(LightbarMesh, FLinearColor(0.12f, 0.16f, 0.24f, 1.f), 0.22f, 0.65f);
				LightbarMesh->SetVisibility(true);
			}
		}
		else
		{
			LightbarMesh->SetVisibility(false);
		}
	}

	// 1. Custom player override drop-in if user saved /Game/CartelLife/Vehicles/SM_PlayerCar
	if (CustomCarMesh && VehicleKind == ECartelVehicleKind::PlayerSedan)
	{
		if (UStaticMesh* OverrideCar = LoadObject<UStaticMesh>(nullptr, TEXT("/Game/CartelLife/Vehicles/SM_PlayerCar.SM_PlayerCar")))
		{
			CustomCarMesh->SetStaticMesh(OverrideCar);
			CustomCarMesh->SetVisibility(true);
			bUsingRealMultiMeshCar = false;
			HidePrimitiveCar();
			return;
		}
	}

	// 2. Auto-load confirmed CitySampleVehicles folder (vehicle06_Car, vehicle01_Van, vehicle04_Truck,
	//    vehicle08_Truck, vehicle10_Bus, vehicle11_Truck, vehicle05_Car, vehicle02_Car)
	if (CustomCarMesh)
	{
		UStaticMesh* RealBody = nullptr;
		UStaticMesh* RealGlass = nullptr;
		UStaticMesh* WmFL = nullptr;
		UStaticMesh* WmFR = nullptr;
		UStaticMesh* WmRL = nullptr;
		UStaticMesh* WmRR = nullptr;

		FAssetRegistryModule& ARModule = FModuleManager::LoadModuleChecked<FAssetRegistryModule>(TEXT("AssetRegistry"));
		IAssetRegistry& AR = ARModule.Get();
		TArray<FAssetData> VehAssets;
		const FString DirectPath = FString::Printf(TEXT("/Game/CitySampleVehicles/%s"), *FolderHint);
		AR.GetAssetsByPath(FName(*DirectPath), VehAssets, true);
		if (VehAssets.Num() == 0)
		{
			AR.GetAssetsByPath(FName(TEXT("/Game/CitySampleVehicles")), VehAssets, true);
		}

		auto MatchFolder = [&](const FString& Pkg) -> bool {
			return Pkg.Contains(FolderHint, ESearchCase::IgnoreCase)
				|| (FolderHint.Contains(TEXT("_")) && Pkg.Contains(FolderHint.Left(9), ESearchCase::IgnoreCase));
		};

		for (const FAssetData& Data : VehAssets)
		{
			if (Data.AssetClassPath.GetAssetName() != FName(TEXT("StaticMesh"))) continue;
			const FString Pkg = Data.PackageName.ToString();
			if (!MatchFolder(Pkg)) continue;
			const FString Name = Data.AssetName.ToString();
			if (!RealBody && Name.Contains(TEXT("No_Wheel"), ESearchCase::IgnoreCase))
			{
				RealBody = Cast<UStaticMesh>(Data.GetAsset());
			}
			else if (!RealGlass && (Name.Contains(TEXT("All_Trans"), ESearchCase::IgnoreCase) || Name.Contains(TEXT("Glass"), ESearchCase::IgnoreCase)))
			{
				RealGlass = Cast<UStaticMesh>(Data.GetAsset());
			}
			else if (!WmFL && Name.Contains(TEXT("Wheel_Front_L"), ESearchCase::IgnoreCase))
			{
				WmFL = Cast<UStaticMesh>(Data.GetAsset());
			}
			else if (!WmFR && Name.Contains(TEXT("Wheel_Front_R"), ESearchCase::IgnoreCase))
			{
				WmFR = Cast<UStaticMesh>(Data.GetAsset());
			}
			else if (!WmRL && Name.Contains(TEXT("Wheel_Rear_L"), ESearchCase::IgnoreCase))
			{
				WmRL = Cast<UStaticMesh>(Data.GetAsset());
			}
			else if (!WmRR && Name.Contains(TEXT("Wheel_Rear_R"), ESearchCase::IgnoreCase))
			{
				WmRR = Cast<UStaticMesh>(Data.GetAsset());
			}
		}

		// Single-mesh fallback inside requested folder
		if (!RealBody)
		{
			for (const FAssetData& Data : VehAssets)
			{
				if (Data.AssetClassPath.GetAssetName() != FName(TEXT("StaticMesh"))) continue;
				const FString Pkg = Data.PackageName.ToString();
				const FString Name = Data.AssetName.ToString();
				if (MatchFolder(Pkg)
					&& !Name.Contains(TEXT("Wheel"), ESearchCase::IgnoreCase)
					&& !Name.Contains(TEXT("Trans"), ESearchCase::IgnoreCase)
					&& !Name.Contains(TEXT("Glass"), ESearchCase::IgnoreCase)
					&& !Name.Contains(TEXT("Col"), ESearchCase::IgnoreCase))
				{
					RealBody = Cast<UStaticMesh>(Data.GetAsset());
					break;
				}
			}
		}

		// Ultimate fallback to vehicle02_Car when a folder isn't cooked
		if (!RealBody && !FolderHint.Contains(TEXT("vehicle02"), ESearchCase::IgnoreCase))
		{
			RealBody = LoadObject<UStaticMesh>(nullptr, TEXT("/Game/CitySampleVehicles/vehicle02_Car/Mesh/SM_vehCar_vehicle02_No_Wheel.SM_vehCar_vehicle02_No_Wheel"));
			RealGlass = LoadObject<UStaticMesh>(nullptr, TEXT("/Game/CitySampleVehicles/vehicle02_Car/Mesh/SM_All_Trans_vehCar_vehicle02.SM_All_Trans_vehCar_vehicle02"));
			WmFL = LoadObject<UStaticMesh>(nullptr, TEXT("/Game/CitySampleVehicles/vehicle02_Car/Mesh/SM_Wheel_Front_L_vehCar_vehicle02.SM_Wheel_Front_L_vehCar_vehicle02"));
			WmFR = LoadObject<UStaticMesh>(nullptr, TEXT("/Game/CitySampleVehicles/vehicle02_Car/Mesh/SM_Wheel_Front_R_vehCar_vehicle02.SM_Wheel_Front_R_vehCar_vehicle02"));
			WmRL = LoadObject<UStaticMesh>(nullptr, TEXT("/Game/CitySampleVehicles/vehicle02_Car/Mesh/SM_Wheel_Rear_L_vehCar_vehicle02.SM_Wheel_Rear_L_vehCar_vehicle02"));
			WmRR = LoadObject<UStaticMesh>(nullptr, TEXT("/Game/CitySampleVehicles/vehicle02_Car/Mesh/SM_Wheel_Rear_R_vehCar_vehicle02.SM_Wheel_Rear_R_vehCar_vehicle02"));
		}

		if (RealBody)
		{
			CustomCarMesh->SetStaticMesh(RealBody);
			CustomCarMesh->SetVisibility(true);
			bUsingRealMultiMeshCar = true;

			if (RealGlass && RealCarGlass)
			{
				RealCarGlass->SetStaticMesh(RealGlass);
				RealCarGlass->SetVisibility(true);
			}

			const FVector BodyExtent = RealBody->GetBounds().BoxExtent;
			if (LightbarMesh && VehicleKind == ECartelVehicleKind::PoliceCruiser)
			{
				LightbarMesh->SetRelativeLocation(FVector(8.f, 0.f, FMath::Max(148.f, BodyExtent.Z * 1.92f)));
			}
			if (PoliceBeaconRed && PoliceBeaconBlue && VehicleKind == ECartelVehicleKind::PoliceCruiser)
			{
				const float BeaconZ = FMath::Max(168.f, BodyExtent.Z * 2.08f);
				PoliceBeaconRed->SetRelativeLocation(FVector(8.f, -34.f, BeaconZ));
				PoliceBeaconBlue->SetRelativeLocation(FVector(8.f, 34.f, BeaconZ));
			}

			auto SetupRealWheel = [&](UStaticMeshComponent* W, UStaticMesh* Wm, const FVector& FallbackAxle) {
				if (!W || !Wm) return;
				W->SetStaticMesh(Wm);
				const FVector Origin = Wm->GetBounds().Origin;
				W->SetRelativeLocation(Origin.Size() < 20.f ? FallbackAxle : FVector::ZeroVector);
				W->SetVisibility(true);
			};
			SetupRealWheel(RealWheelFL, WmFL, FVector(138.f, -86.f, 34.f));
			SetupRealWheel(RealWheelFR, WmFR, FVector(138.f, 86.f, 34.f));
			SetupRealWheel(RealWheelRL, WmRL, FVector(-138.f, -86.f, 34.f));
			SetupRealWheel(RealWheelRR, WmRR, FVector(-138.f, 86.f, 34.f));
			HidePrimitiveCar();
			return;
		}
	}

	// Class-sized primitive fallback
	UStaticMesh* Cube = LoadBasicShape(TEXT("/Engine/BasicShapes/Cube.Cube"));
	UStaticMesh* Cyl = LoadBasicShape(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	if (!Cube) return;

	FVector BodyScale(4.1f, 1.85f, 0.68f);
	FVector CabinScale(2.25f, 1.62f, 0.56f);
	FLinearColor BodyColor(0.08f, 0.10f, 0.15f, 1.f);
	if (VehicleKind == ECartelVehicleKind::CityCoach)
	{
		BodyScale = FVector(9.6f, 2.45f, 2.25f);
		CabinScale = FVector(8.8f, 2.2f, 0.65f);
		BodyColor = FLinearColor(0.14f, 0.24f, 0.44f, 1.f);
	}
	else if (VehicleKind == ECartelVehicleKind::FreightLorry || VehicleKind == ECartelVehicleKind::TrashTruck)
	{
		BodyScale = FVector(7.2f, 2.35f, 1.85f);
		CabinScale = FVector(2.2f, 2.1f, 1.15f);
		BodyColor = (VehicleKind == ECartelVehicleKind::TrashTruck)
			? FLinearColor(0.14f, 0.30f, 0.18f, 1.f)
			: FLinearColor(0.58f, 0.56f, 0.52f, 1.f);
	}
	else if (VehicleKind == ECartelVehicleKind::CargoVan)
	{
		BodyScale = FVector(4.8f, 1.98f, 1.42f);
		CabinScale = FVector(2.6f, 1.82f, 0.72f);
		BodyColor = FLinearColor(0.66f, 0.66f, 0.64f, 1.f);
	}
	else if (VehicleKind == ECartelVehicleKind::PoliceCruiser)
	{
		BodyColor = FLinearColor(0.06f, 0.08f, 0.12f, 1.f);
	}

	ChassisMesh->SetStaticMesh(Cube);
	ChassisMesh->SetRelativeLocation(FVector(0.f, 0.f, 34.f + BodyScale.Z * 34.f));
	ChassisMesh->SetRelativeScale3D(BodyScale);
	MakeSolidDynamicMat(ChassisMesh, BodyColor, 0.28f, 0.58f);

	CabinMesh->SetStaticMesh(Cube);
	CabinMesh->SetRelativeLocation(FVector(BodyScale.X > 5.f ? BodyScale.X * 26.f : -18.f, 0.f, 70.f + BodyScale.Z * 58.f));
	CabinMesh->SetRelativeScale3D(CabinScale);
	MakeSolidDynamicMat(CabinMesh, FLinearColor(0.05f, 0.07f, 0.10f, 1.f), 0.18f, 0.42f);

	const float AxleX = FMath::Max(128.f, BodyScale.X * 32.f);
	const float AxleY = FMath::Max(88.f, BodyScale.Y * 46.f);
	auto SetupWheel = [&](UStaticMeshComponent* W, const FVector& Loc) {
		if (!W) return;
		W->SetStaticMesh(Cyl ? Cyl : Cube);
		W->SetRelativeLocation(Loc);
		W->SetRelativeRotation(FRotator(0.f, 0.f, 90.f));
		W->SetRelativeScale3D(FVector(0.68f, 0.68f, 0.26f));
		MakeSolidDynamicMat(W, FLinearColor(0.04f, 0.04f, 0.05f, 1.f), 0.85f, 0.05f);
	};
	SetupWheel(WheelFL, FVector(AxleX, -AxleY, 34.f));
	SetupWheel(WheelFR, FVector(AxleX, AxleY, 34.f));
	SetupWheel(WheelRL, FVector(-AxleX, -AxleY, 34.f));
	SetupWheel(WheelRR, FVector(-AxleX, AxleY, 34.f));
}

void ACartelVehicle::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);

	if (VehicleKind == ECartelVehicleKind::PoliceCruiser && PoliceBeaconRed && PoliceBeaconBlue)
	{
		SirenPhase += DeltaTime * 6.5;
		const bool bFlashRed = FMath::Sin(SirenPhase) >= 0.0;
		PoliceBeaconRed->SetIntensity(bFlashRed ? 2600.f : 0.f);
		PoliceBeaconBlue->SetIntensity(bFlashRed ? 0.f : 2600.f);
	}

	if (bTrafficActive && !bDriverInside && RoutePoints.Num() >= 2)
	{
		UpdateTrafficCruise(DeltaTime);
	}
}

void ACartelVehicle::UpdateTrafficCruise(float DeltaTime)
{
	const FVector MyLoc = GetActorLocation();
	float TargetSpeed = CruiseSpeed;

	// Gently brake if the player walks into the lane OR if a building/vehicle blocks the bumper
	if (UWorld* World = GetWorld())
	{
		if (APawn* Player = UGameplayStatics::GetPlayerPawn(World, 0))
		{
			const FVector ToPlayer = Player->GetActorLocation() - MyLoc;
			const float Dist = ToPlayer.Size2D();
			if (Dist < 420.f && FVector::DotProduct(GetActorForwardVector(), ToPlayer.GetSafeNormal2D()) > 0.55f)
			{
				TargetSpeed = 0.f;
			}
		}
		if (TargetSpeed > 0.f)
		{
			FHitResult FwdHit;
			FCollisionQueryParams TraceParams(SCENE_QUERY_STAT(CartelTrafficFwd), false, this);
			const FVector TraceStart = MyLoc + GetActorForwardVector() * 240.f + FVector(0.f, 0.f, 95.f);
			const FVector TraceEnd = TraceStart + GetActorForwardVector() * 440.f;
			if (World->LineTraceSingleByChannel(FwdHit, TraceStart, TraceEnd, ECC_Visibility, TraceParams) && FwdHit.bBlockingHit)
			{
				TargetSpeed = 0.f;
			}
		}
	}

	CurrentSpeed = FMath::FInterpTo(CurrentSpeed, TargetSpeed, DeltaTime, 2.8f);

	const FVector Goal = RoutePoints[CurrentRouteIdx];
	FVector ToGoal = Goal - MyLoc;
	ToGoal.Z = 0.f;
	if (ToGoal.Size() < 280.f)
	{
		CurrentRouteIdx = (CurrentRouteIdx + 1) % RoutePoints.Num();
	}
	else if (CurrentSpeed > 5.f)
	{
		const FRotator DesiredRot = ToGoal.Rotation();
		const FRotator CurRot = GetActorRotation();
		const FRotator SmoothRot = FMath::RInterpTo(CurRot, FRotator(0.f, DesiredRot.Yaw, 0.f), DeltaTime, 3.2f);
		SetActorRotation(SmoothRot);

		FVector NextLoc = MyLoc + GetActorForwardVector() * CurrentSpeed * DeltaTime;
		NextLoc.Z = FCartelRealAssets::SnapPointToGround(GetWorld(), NextLoc, MyLoc.Z).Z + 2.f;
		SetActorLocation(NextLoc);

		if (bUsingRealMultiMeshCar && RealWheelFL && RealWheelFL->GetRelativeLocation().Size() > 5.f)
		{
			WheelSpinPitch = FMath::Fmod(WheelSpinPitch - CurrentSpeed * DeltaTime * 0.95f, 360.f);
			RealWheelFL->SetRelativeRotation(FRotator(WheelSpinPitch, 0.f, 0.f));
			RealWheelFR->SetRelativeRotation(FRotator(WheelSpinPitch, 0.f, 0.f));
			RealWheelRL->SetRelativeRotation(FRotator(WheelSpinPitch, 0.f, 0.f));
			RealWheelRR->SetRelativeRotation(FRotator(WheelSpinPitch, 0.f, 0.f));
		}
	}
}

void ACartelVehicle::SetHeadlightsActive(bool bActive)
{
	if (HeadlightGlow)
	{
		HeadlightGlow->SetIntensity(bActive ? 1850.f : 0.f);
	}
}

void ACartelVehicle::SetDriverOccupied(bool bOccupied)
{
	bDriverInside = bOccupied;
	if (bOccupied)
	{
		bTrafficActive = false;
	}
	else
	{
		CurrentSpeed = 0.f;
	}
	SetActorEnableCollision(!bOccupied);
	SetHeadlightsActive(bOccupied);
}

void ACartelVehicle::ApplyDriveInput(float Throttle, float Steering, float DeltaTime)
{
	float MaxFwd = 1480.f;
	if (VehicleKind == ECartelVehicleKind::CityCoach) MaxFwd = 1120.f;
	else if (VehicleKind == ECartelVehicleKind::FreightLorry || VehicleKind == ECartelVehicleKind::TrashTruck) MaxFwd = 1180.f;
	else if (VehicleKind == ECartelVehicleKind::CargoVan) MaxFwd = 1320.f;
	else if (VehicleKind == ECartelVehicleKind::PoliceCruiser) MaxFwd = 1650.f;

	const float MaxRev = -520.f;
	if (FMath::Abs(Throttle) > 0.05f)
	{
		CurrentSpeed = FMath::Clamp(CurrentSpeed + Throttle * 1180.f * DeltaTime, MaxRev, MaxFwd);
	}
	else
	{
		CurrentSpeed = FMath::FInterpTo(CurrentSpeed, 0.f, DeltaTime, 2.8f);
	}

	if (FMath::Abs(CurrentSpeed) > 15.f && FMath::Abs(Steering) > 0.05f)
	{
		const float TurnDir = CurrentSpeed >= 0.f ? 1.f : -1.f;
		FRotator Rot = GetActorRotation();
		Rot.Yaw += Steering * 88.f * TurnDir * DeltaTime;
		SetActorRotation(Rot);
	}

	// Spin real wheels & steer front wheels visually
	if (bUsingRealMultiMeshCar)
	{
		WheelSpinPitch = FMath::Fmod(WheelSpinPitch - CurrentSpeed * DeltaTime * 0.95f, 360.f);
		FrontSteerYaw = FMath::FInterpTo(FrontSteerYaw, Steering * 26.f, DeltaTime, 8.f);
		if (RealWheelFL && RealWheelFL->GetRelativeLocation().Size() > 5.f)
		{
			RealWheelFL->SetRelativeRotation(FRotator(WheelSpinPitch, FrontSteerYaw, 0.f));
			RealWheelFR->SetRelativeRotation(FRotator(WheelSpinPitch, FrontSteerYaw, 0.f));
			RealWheelRL->SetRelativeRotation(FRotator(WheelSpinPitch, 0.f, 0.f));
			RealWheelRR->SetRelativeRotation(FRotator(WheelSpinPitch, 0.f, 0.f));
		}
	}

	FVector Loc = GetActorLocation() + GetActorForwardVector() * CurrentSpeed * DeltaTime;
	FVector MinB(-10600.f, -10600.f, 0.f);
	FVector MaxB(10600.f, 10600.f, 0.f);
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
		{
			MinB = Sub->GetWorldMinBounds();
			MaxB = Sub->GetWorldMaxBounds();
		}
	}
	Loc.X = FMath::Clamp(Loc.X, MinB.X, MaxB.X);
	Loc.Y = FMath::Clamp(Loc.Y, MinB.Y, MaxB.Y);
	Loc.Z = FCartelRealAssets::SnapPointToGround(GetWorld(), Loc, Loc.Z).Z + 2.f;
	SetActorLocation(Loc);
}

FString ACartelVehicle::GetPromptText() const
{
	return bDriverInside
		? FString::Printf(TEXT("[F] Exit %s"), *DisplayLabel)
		: FString::Printf(TEXT("[F] Drive %s (WASD steer, F exit)"), *DisplayLabel);
}
