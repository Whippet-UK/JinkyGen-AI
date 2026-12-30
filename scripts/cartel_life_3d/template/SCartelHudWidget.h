#pragma once

#include "CoreMinimal.h"
#include "Widgets/SCompoundWidget.h"

class UCartelGameSubsystem;

class __CL_API__ SCartelHudWidget : public SCompoundWidget
{
public:
	SLATE_BEGIN_ARGS(SCartelHudWidget) {}
		SLATE_ARGUMENT(UCartelGameSubsystem*, Subsystem)
	SLATE_END_ARGS()

	void Construct(const FArguments& InArgs);
	virtual ~SCartelHudWidget() override;

protected:
	virtual void Tick(const FGeometry& AllottedGeometry, const double InCurrentTime, const float InDeltaTime) override;

private:
	FText GetTopStatsText() const;
	FText GetClockAndCurfewText() const;
	FText GetObjectiveText() const;
	EVisibility GetSuspicionVisibility() const;
	TOptional<float> GetSuspicionFraction() const;
	FSlateColor GetSuspicionBarColor() const;
	FText GetFpsText() const;
	FText GetNextStepText() const;
	FText GetInteractPromptText() const;
	EVisibility GetInteractPromptVisibility() const;
	FText GetToastTitleText() const;
	FText GetToastBodyText() const;
	EVisibility GetToastVisibility() const;
	FSlateColor GetToastBorderColor() const;
	EVisibility GetPhoneVisibility() const;
	EVisibility GetPhoneHomeVisibility() const;
	EVisibility GetPhoneAppHeaderVisibility() const;
	EVisibility GetPhoneTab0Visibility() const;
	EVisibility GetPhoneTab1Visibility() const;
	EVisibility GetPhoneTab2Visibility() const;
	EVisibility GetPhoneTab3Visibility() const;
	FSlateColor GetPhoneTabTint(int32 TabIdx) const;
	FText GetPhoneStatusClockText() const;
	FText GetPhoneHeroDateZoneText() const;
	FText GetPhoneHeroCashText() const;
	FText GetPhoneHeroWantedText() const;
	FText GetPhoneMarketNotifText() const;
	FText GetPhoneSupplyBadgeText() const;
	FText GetPhoneCrewBadgeText() const;
	FText GetPhoneActiveAppTitleText() const;
	FText GetPhoneBatteryText() const;
	EVisibility GetHelpVisibility() const;
	EVisibility GetDevVisibility() const;
	EVisibility GetSettingsVisibility() const;
	EVisibility GetDealVisibility() const;
	EVisibility GetVictoryVisibility() const;
	EVisibility GetMinimapVisibility() const;
	FText GetPhoneSupplyStatusText() const;
	FText GetCrewSummaryText() const;
	FText GetGearTurfSummaryText() const;
	FText GetOpsTravelSummaryText() const;
	FText GetWantedStarsText() const;
	FSlateColor GetWantedStarsColor() const;
	FText GetPendingDealText() const;
	FText GetVictoryStatsText() const;
	FText GetOrdersSummaryText() const;
	FText GetSaveSummaryText() const;
	FText GetSettingsSummaryText() const;
	FText GetDebugSummaryText() const;
	FText GetActivityLogText() const;

	// v1.6.443 Reference-inspired HUD & dynamic empire drawers
	FText GetDirtyCashText() const;
	FText GetCleanCashText() const;
	FText GetHudTopMetaText() const;
	FText GetHeatLevelLabelText() const;
	FSlateColor GetHeatSegmentColor(int32 SegmentIdx) const;
	EVisibility GetRecruitsVisibility() const;
	EVisibility GetTurfWarsVisibility() const;
	EVisibility GetPropertiesVisibility() const;
	EVisibility GetRoutesVisibility() const;
	EVisibility GetHudOverlayChipsVisibility() const;
	EVisibility GetMoreRecruitsVisibility() const;
	FText GetMoreRecruitsBadgeText() const;
	FText GetRecruitsHeaderText() const;
	FText GetTurfWarsHeaderText() const;
	FText GetPropertiesText() const;
	FText GetRoutesText() const;
	FText GetRecruitsBadgeText() const;
	FText GetTurfBadgeText() const;
	void RebuildDynamicPanels();

	void UpdateMinimapDots();
	FReply OnQuitClicked();

	TWeakObjectPtr<UCartelGameSubsystem> Sub;
	TSharedPtr<class SBorder> MapPlayerDot;
	TSharedPtr<class SBorder> MapCarDot;
	TSharedPtr<class SBorder> MapCopDot0;
	TSharedPtr<class SBorder> MapCopDot1;
	TSharedPtr<class SHorizontalBox> ProximityRecruitsBox;
	TSharedPtr<class SVerticalBox> RecruitsRosterBox;
	TSharedPtr<class SVerticalBox> CitizensMarketBox;
	TSharedPtr<class SVerticalBox> TakeoverPlotsBox;
	TSharedPtr<class SVerticalBox> WorldMapGridBox;
	TSharedPtr<class SVerticalBox> QuickBuyBox;
	TSharedPtr<struct FSlateBrush> HudPanelBrush;
	TSharedPtr<struct FSlateBrush> HudCardBrush;
	TSharedPtr<struct FSlateBrush> HudSubCardBrush;
	TSharedPtr<struct FSlateBrush> HudEmblemBrush;
	TSharedPtr<struct FSlateBrush> HudDirtyBrush;
	TSharedPtr<struct FSlateBrush> HudCleanBrush;
	TSharedPtr<struct FSlateBrush> HudAvatarWhiteBrush;
	TSharedPtr<struct FSlateBrush> HudBarWhiteBrush;
	TSharedPtr<struct FSlateBrush> HudPillWhiteBrush;
	int32 LastBuiltRevision = -1;
	TArray<TSharedPtr<struct FSlateBrush>> PhoneBrushes;
	TArray<TSharedPtr<struct FButtonStyle>> PhoneButtonStyles;
	double SmoothedFps = 60.0;
	double SmoothedMs = 16.6;
};
