#include "CartelGameMode.h"
#include "CartelCharacter.h"
#include "CartelGameSubsystem.h"

#include "Components/InputComponent.h"
#include "Engine/GameInstance.h"
#include "InputCoreTypes.h"

ACartelPlayerController::ACartelPlayerController()
{
	bShowMouseCursor = false;
	bEnableClickEvents = true;
	bEnableMouseOverEvents = true;
}

void ACartelPlayerController::BeginPlay()
{
	Super::BeginPlay();
	RefreshInputModeForHud();

	if (UGameInstance* GI = GetGameInstance())
	{
		if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
		{
			Sub->EnsureWorldAndHudReady(GetWorld());
		}
	}
}

void ACartelPlayerController::SetupInputComponent()
{
	Super::SetupInputComponent();
	if (!InputComponent) return;

	InputComponent->BindKey(EKeys::F1, IE_Pressed, this, &ACartelPlayerController::OnToggleHelp).bExecuteWhenPaused = true;
	InputComponent->BindKey(EKeys::H, IE_Pressed, this, &ACartelPlayerController::OnToggleHelp).bExecuteWhenPaused = true;
	InputComponent->BindKey(EKeys::F2, IE_Pressed, this, &ACartelPlayerController::OnToggleDev).bExecuteWhenPaused = true;
	InputComponent->BindKey(EKeys::Tab, IE_Pressed, this, &ACartelPlayerController::OnTogglePhone).bExecuteWhenPaused = true;
	InputComponent->BindKey(EKeys::P, IE_Pressed, this, &ACartelPlayerController::OnTogglePhone).bExecuteWhenPaused = true;
	InputComponent->BindKey(EKeys::O, IE_Pressed, this, &ACartelPlayerController::OnToggleSettings).bExecuteWhenPaused = true;
	InputComponent->BindKey(EKeys::F5, IE_Pressed, this, &ACartelPlayerController::OnQuickSave).bExecuteWhenPaused = true;
	InputComponent->BindKey(EKeys::F9, IE_Pressed, this, &ACartelPlayerController::OnQuickLoad).bExecuteWhenPaused = true;
	InputComponent->BindKey(EKeys::Escape, IE_Pressed, this, &ACartelPlayerController::OnEscapePressed).bExecuteWhenPaused = true;
}

void ACartelPlayerController::RefreshInputModeForHud()
{
	bool bDrawerOpen = false;
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
		{
			bDrawerOpen = Sub->IsAnyDrawerOpen();
		}
	}

	if (bDrawerOpen)
	{
		FInputModeGameAndUI Mode;
		Mode.SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
		Mode.SetHideCursorDuringCapture(false);
		SetInputMode(Mode);
		bShowMouseCursor = true;
	}
	else
	{
		FInputModeGameOnly Mode;
		SetInputMode(Mode);
		bShowMouseCursor = false;
	}
}

void ACartelPlayerController::OnToggleHelp()
{
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
		{
			Sub->ToggleHelp();
		}
	}
}

void ACartelPlayerController::OnToggleDev()
{
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
		{
			Sub->ToggleDevPanel();
		}
	}
}

void ACartelPlayerController::OnTogglePhone()
{
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
		{
			Sub->TogglePhone();
		}
	}
}

void ACartelPlayerController::OnToggleSettings()
{
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
		{
			Sub->ToggleSettings();
		}
	}
}

void ACartelPlayerController::OnQuickSave()
{
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
		{
			Sub->SaveSlot(Sub->GetState().ActiveSaveSlot);
		}
	}
}

void ACartelPlayerController::OnQuickLoad()
{
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
		{
			Sub->LoadSlot(Sub->GetState().ActiveSaveSlot);
		}
	}
}

void ACartelPlayerController::OnEscapePressed()
{
	if (UGameInstance* GI = GetGameInstance())
	{
		if (UCartelGameSubsystem* Sub = GI->GetSubsystem<UCartelGameSubsystem>())
		{
			if (Sub->IsAnyDrawerOpen())
			{
				Sub->CloseAllDrawers();
			}
			else
			{
				Sub->ToggleHelp();
			}
		}
	}
}

ACartelGameMode::ACartelGameMode()
{
	DefaultPawnClass = ACartelCharacter::StaticClass();
	PlayerControllerClass = ACartelPlayerController::StaticClass();
}
