#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/PlayerController.h"
#include "CartelGameMode.generated.h"

UCLASS()
class __CL_API__ ACartelPlayerController : public APlayerController
{
	GENERATED_BODY()

public:
	ACartelPlayerController();

	void RefreshInputModeForHud();

protected:
	virtual void BeginPlay() override;
	virtual void SetupInputComponent() override;

private:
	void OnToggleHelp();
	void OnToggleDev();
	void OnTogglePhone();
	void OnToggleSettings();
	void OnToggleProperties();
	void OnToggleRecruits();
	void OnToggleRoutes();
	void OnToggleTurfWars();
	void OnNextDay();
	void OnToggleCursor();
	void OnQuickSave();
	void OnQuickLoad();
	void OnEscapePressed();
};

UCLASS()
class __CL_API__ ACartelGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	ACartelGameMode();
};
