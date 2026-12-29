#pragma once

#include "CoreMinimal.h"
#include "Widgets/SCompoundWidget.h"

class SBorder;
class STextBlock;
class SVerticalBox;
class UC2CGameSubsystem;

enum class EC2CDrawerTab : uint8
{
	None,
	Routes,
	Properties,
	Crew,
	Market,
	TurfWars,
	Help,
	Dev
};

class SC2CHudWidget : public SCompoundWidget
{
public:
	SLATE_BEGIN_ARGS(SC2CHudWidget) {}
		SLATE_ARGUMENT(UC2CGameSubsystem*, Subsystem)
	SLATE_END_ARGS()

	void Construct(const FArguments& InArgs);
	virtual ~SC2CHudWidget();

	virtual void Tick(const FGeometry& AllottedGeometry, const double InCurrentTime, const float InDeltaTime) override;

	void RefreshAll();
	void OpenTab(EC2CDrawerTab Tab);
	void ToggleHelpTab();
	void ToggleDevTab();
	void CloseDrawer();

private:
	FReply HandleTabClick(EC2CDrawerTab Tab);
	FReply HandleNextDay();
	FReply HandleFocusCam();
	FReply HandleToggleFps();
	FReply HandleToggleActivity();
	FReply HandleDismissToast();

	void RebuildToast();
	void RebuildQueuedJobs();
	void RebuildActivityLog();
	void RebuildDrawerContent();
	void RebuildHeatSegments();

	TSharedRef<SWidget> BuildRoutesPanel(UC2CGameSubsystem* Sub);
	TSharedRef<SWidget> BuildPropertiesPanel(UC2CGameSubsystem* Sub);
	TSharedRef<SWidget> BuildCrewPanel(UC2CGameSubsystem* Sub);
	TSharedRef<SWidget> BuildMarketPanel(UC2CGameSubsystem* Sub);
	TSharedRef<SWidget> BuildTurfWarsPanel(UC2CGameSubsystem* Sub);
	TSharedRef<SWidget> BuildHelpPanel(UC2CGameSubsystem* Sub);
	TSharedRef<SWidget> BuildDevPanel(UC2CGameSubsystem* Sub);

	TSharedRef<SWidget> MakeSectionHeader(const FString& Title, const FString& Subtitle);
	TSharedRef<SWidget> MakeBadge(const FString& Text, const FLinearColor& Bg, const FLinearColor& Fg);
	TSharedRef<SWidget> MakeActionButton(const FString& Label, const FLinearColor& Color, TFunction<void()> OnPress, bool bEnabled = true);

	TWeakObjectPtr<UC2CGameSubsystem> SubsystemPtr;
	FDelegateHandle StateChangedHandle;
	FDelegateHandle ToggleHelpHandle;
	FDelegateHandle ToggleDevHandle;
	FDelegateHandle CloseDrawerHandle;

	EC2CDrawerTab ActiveTab = EC2CDrawerTab::None;
	bool bShowFps = true;
	bool bShowActivity = true;
	bool bConfirmNewGame = false;

	// Live FPS smoothing for standalone performance testing
	double FpsAccumTime = 0.0;
	int32 FpsFrameCount = 0;

	// Cached live widgets
	TSharedPtr<STextBlock> TxtProperty;
	TSharedPtr<STextBlock> TxtDirtyCash;
	TSharedPtr<STextBlock> TxtCleanCash;
	TSharedPtr<STextBlock> TxtStash;
	TSharedPtr<STextBlock> TxtRepWeapons;
	TSharedPtr<STextBlock> TxtHeatLabel;
	TSharedPtr<STextBlock> TxtDay;
	TSharedPtr<STextBlock> TxtFps;
	TSharedPtr<STextBlock> TxtNextGoal;
	TSharedPtr<STextBlock> TxtForecast;
	TSharedPtr<STextBlock> TxtPendingBadge;

	TSharedPtr<SHorizontalBox> HeatBarBox;
	TSharedPtr<SBorder> ToastBorder;
	TSharedPtr<STextBlock> ToastTitle;
	TSharedPtr<STextBlock> ToastMessage;
	TSharedPtr<SVerticalBox> QueuedJobsBox;
	TSharedPtr<SVerticalBox> ActivityLogBox;
	TSharedPtr<SBorder> ActivityContainer;
	TSharedPtr<SBorder> DrawerBorder;
	TSharedPtr<STextBlock> DrawerTitle;
	TSharedPtr<SVerticalBox> DrawerContentBox;
	TSharedPtr<SBorder> VictoryBanner;
};
