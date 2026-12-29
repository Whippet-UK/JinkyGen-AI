#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/PlayerController.h"
#include "C2CGameMode.generated.h"

UCLASS()
class __C2C_API__ AC2CPlayerController : public APlayerController
{
	GENERATED_BODY()

public:
	AC2CPlayerController();

protected:
	virtual void BeginPlay() override;
	virtual void SetupInputComponent() override;

private:
	void OnToggleHelp();
	void OnToggleDev();
	void OnFocusCamera();
	void OnCloseDrawer();
	void ApplyUiInputMode();
};

UCLASS()
class __C2C_API__ AC2CGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	AC2CGameMode();
};
