#include "C2CGameMode.h"
#include "C2CGameSubsystem.h"
#include "Engine/GameInstance.h"
#include "GameFramework/DefaultPawn.h"
#include "InputCoreTypes.h"

AC2CPlayerController::AC2CPlayerController()
{
	bShowMouseCursor = true;
	bEnableClickEvents = true;
	bEnableMouseOverEvents = true;
}

void AC2CPlayerController::BeginPlay()
{
	Super::BeginPlay();
	ApplyUiInputMode();
}

void AC2CPlayerController::ApplyUiInputMode()
{
	bShowMouseCursor = true;
	bEnableClickEvents = true;
	bEnableMouseOverEvents = true;

	FInputModeGameAndUI Mode;
	Mode.SetHideCursorDuringCapture(false);
	Mode.SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
	SetInputMode(Mode);
}

void AC2CPlayerController::SetupInputComponent()
{
	Super::SetupInputComponent();
	if (InputComponent)
	{
		InputComponent->BindKey(EKeys::F1, IE_Pressed, this, &AC2CPlayerController::OnToggleHelp);
		InputComponent->BindKey(EKeys::F2, IE_Pressed, this, &AC2CPlayerController::OnToggleDev);
		InputComponent->BindKey(EKeys::H, IE_Pressed, this, &AC2CPlayerController::OnToggleHelp);
		InputComponent->BindKey(EKeys::R, IE_Pressed, this, &AC2CPlayerController::OnFocusCamera);
		InputComponent->BindKey(EKeys::Escape, IE_Pressed, this, &AC2CPlayerController::OnCloseDrawer);
	}
}

void AC2CPlayerController::OnToggleHelp()
{
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UC2CGameSubsystem* Sub = GI->GetSubsystem<UC2CGameSubsystem>())
		{
			Sub->RequestToggleHelp();
		}
	}
}

void AC2CPlayerController::OnToggleDev()
{
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UC2CGameSubsystem* Sub = GI->GetSubsystem<UC2CGameSubsystem>())
		{
			Sub->RequestToggleDev();
		}
	}
}

void AC2CPlayerController::OnFocusCamera()
{
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UC2CGameSubsystem* Sub = GI->GetSubsystem<UC2CGameSubsystem>())
		{
			Sub->FocusDioramaCamera();
		}
	}
}

void AC2CPlayerController::OnCloseDrawer()
{
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UC2CGameSubsystem* Sub = GI->GetSubsystem<UC2CGameSubsystem>())
		{
			Sub->RequestCloseDrawer();
		}
	}
}

AC2CGameMode::AC2CGameMode()
{
	DefaultPawnClass = ADefaultPawn::StaticClass();
	PlayerControllerClass = AC2CPlayerController::StaticClass();
}
