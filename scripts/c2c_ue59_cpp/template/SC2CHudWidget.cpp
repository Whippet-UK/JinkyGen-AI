#include "SC2CHudWidget.h"
#include "C2CGameSubsystem.h"

#include "HAL/PlatformTime.h"
#include "Styling/CoreStyle.h"
#include "Widgets/Input/SButton.h"
#include "Widgets/Layout/SBorder.h"
#include "Widgets/Layout/SBox.h"
#include "Widgets/Layout/SScrollBox.h"
#include "Widgets/Layout/SSpacer.h"
#include "Widgets/SBoxPanel.h"
#include "Widgets/SOverlay.h"
#include "Widgets/Text/STextBlock.h"

namespace C2CColors
{
	static const FLinearColor PanelBg(0.055f, 0.075f, 0.11f, 0.94f);
	static const FLinearColor CardBg(0.085f, 0.115f, 0.165f, 0.96f);
	static const FLinearColor Border(0.16f, 0.22f, 0.30f, 1.0f);
	static const FLinearColor DirtyGreen(0.13f, 0.77f, 0.37f, 1.0f);
	static const FLinearColor CleanGold(0.96f, 0.62f, 0.04f, 1.0f);
	static const FLinearColor Sky(0.22f, 0.74f, 0.97f, 1.0f);
	static const FLinearColor HeatMid(0.96f, 0.62f, 0.04f, 1.0f);
	static const FLinearColor DangerRed(0.94f, 0.27f, 0.27f, 1.0f);
	static const FLinearColor TextPrimary(0.95f, 0.96f, 0.98f, 1.0f);
	static const FLinearColor TextMuted(0.60f, 0.66f, 0.75f, 1.0f);
	static const FLinearColor BtnSlate(0.14f, 0.19f, 0.27f, 1.0f);
	static const FLinearColor BtnGreen(0.08f, 0.45f, 0.22f, 1.0f);
	static const FLinearColor BtnSky(0.08f, 0.36f, 0.54f, 1.0f);
	static const FLinearColor BtnAmber(0.55f, 0.34f, 0.04f, 1.0f);
	static const FLinearColor BtnRed(0.52f, 0.12f, 0.12f, 1.0f);
	static const FLinearColor ToastInfoBg(0.07f, 0.20f, 0.32f, 0.97f);
	static const FLinearColor ToastOkBg(0.06f, 0.26f, 0.14f, 0.97f);
	static const FLinearColor ToastWarnBg(0.32f, 0.20f, 0.04f, 0.97f);
	static const FLinearColor ToastErrBg(0.35f, 0.08f, 0.08f, 0.97f);
}

static FLinearColor ToneToColor(EC2CToastTone Tone)
{
	switch (Tone)
	{
	case EC2CToastTone::Success: return C2CColors::DirtyGreen;
	case EC2CToastTone::Warning: return C2CColors::CleanGold;
	case EC2CToastTone::Error: return C2CColors::DangerRed;
	default: return C2CColors::Sky;
	}
}

void SC2CHudWidget::Construct(const FArguments& InArgs)
{
	SubsystemPtr = InArgs._Subsystem;

	if (UC2CGameSubsystem* Sub = SubsystemPtr.Get())
	{
		StateChangedHandle = Sub->OnStateChanged.AddSP(this, &SC2CHudWidget::RefreshAll);
		ToggleHelpHandle = Sub->OnToggleHelpRequested.AddSP(this, &SC2CHudWidget::ToggleHelpTab);
		ToggleDevHandle = Sub->OnToggleDevRequested.AddSP(this, &SC2CHudWidget::ToggleDevTab);
		CloseDrawerHandle = Sub->OnCloseDrawerRequested.AddSP(this, &SC2CHudWidget::CloseDrawer);
	}

	const FSlateBrush* White = FCoreStyle::Get().GetBrush("WhiteBrush");

	ChildSlot
	[
		SNew(SOverlay)
		.Visibility(EVisibility::SelfHitTestInvisible)

		// Top Status Bar + Next Step Guide Banner + Victory Banner
		+ SOverlay::Slot()
		.HAlign(HAlign_Fill)
		.VAlign(VAlign_Top)
		.Padding(FMargin(12.f, 10.f, 12.f, 0.f))
		[
			SNew(SVerticalBox)
			.Visibility(EVisibility::SelfHitTestInvisible)

			// Main Top Bar
			+ SVerticalBox::Slot()
			.AutoHeight()
			[
				SNew(SBorder)
				.BorderImage(White)
				.BorderBackgroundColor(C2CColors::PanelBg)
				.Padding(FMargin(12.f, 8.f))
				[
					SNew(SHorizontalBox)

					+ SHorizontalBox::Slot()
					.AutoWidth()
					.VAlign(VAlign_Center)
					.Padding(FMargin(0.f, 0.f, 14.f, 0.f))
					[
						SNew(SVerticalBox)
						+ SVerticalBox::Slot().AutoHeight()
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("COUCH TO CARTEL")))
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 12))
							.ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
						]
						+ SVerticalBox::Slot().AutoHeight()
						[
							SAssignNew(TxtProperty, STextBlock)
							.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9))
							.ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
						]
					]

					// Counters
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 14.f, 0.f))
					[
						SAssignNew(TxtDirtyCash, STextBlock)
						.Font(FCoreStyle::GetDefaultFontStyle("Bold", 11))
						.ColorAndOpacity(FSlateColor(C2CColors::DirtyGreen))
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 14.f, 0.f))
					[
						SAssignNew(TxtCleanCash, STextBlock)
						.Font(FCoreStyle::GetDefaultFontStyle("Bold", 11))
						.ColorAndOpacity(FSlateColor(C2CColors::CleanGold))
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 12.f, 0.f))
					[
						SAssignNew(TxtStash, STextBlock)
						.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10))
						.ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 12.f, 0.f))
					[
						SAssignNew(TxtRepWeapons, STextBlock)
						.Font(FCoreStyle::GetDefaultFontStyle("Regular", 10))
						.ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
					]

					// 8-Segment Heat Meter
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 12.f, 0.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 5.f, 0.f))
						[
							SAssignNew(TxtHeatLabel, STextBlock)
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 9))
							.ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
						]
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
						[
							SAssignNew(HeatBarBox, SHorizontalBox)
						]
					]

					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 10.f, 0.f))
					[
						SAssignNew(TxtDay, STextBlock)
						.Font(FCoreStyle::GetDefaultFontStyle("Bold", 11))
						.ColorAndOpacity(FSlateColor(C2CColors::Sky))
					]

					+ SHorizontalBox::Slot().FillWidth(1.f)
					[
						SNew(SSpacer)
					]

					// Live FPS Counter (clickable toggle for standalone performance tests)
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 8.f, 0.f))
					[
						SNew(SButton)
						.ButtonColorAndOpacity(C2CColors::CardBg)
						.ContentPadding(FMargin(6.f, 3.f))
						.OnClicked(this, &SC2CHudWidget::HandleToggleFps)
						[
							SAssignNew(TxtFps, STextBlock)
							.Text(FText::FromString(TEXT("FPS: --")))
							.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9))
							.ColorAndOpacity(FSlateColor(C2CColors::Sky))
						]
					]

					// Action Buttons
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(2.f, 0.f))
					[
						SNew(SButton).ButtonColorAndOpacity(C2CColors::BtnSlate).ContentPadding(FMargin(8.f, 5.f))
						.OnClicked(this, &SC2CHudWidget::HandleTabClick, EC2CDrawerTab::Routes)
						[
							SNew(STextBlock).Text(FText::FromString(TEXT("Routes")))
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10)).ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
						]
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(2.f, 0.f))
					[
						SNew(SButton).ButtonColorAndOpacity(C2CColors::BtnSlate).ContentPadding(FMargin(8.f, 5.f))
						.OnClicked(this, &SC2CHudWidget::HandleTabClick, EC2CDrawerTab::Properties)
						[
							SNew(STextBlock).Text(FText::FromString(TEXT("Tiers")))
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10)).ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
						]
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(2.f, 0.f))
					[
						SNew(SButton).ButtonColorAndOpacity(C2CColors::BtnSlate).ContentPadding(FMargin(8.f, 5.f))
						.OnClicked(this, &SC2CHudWidget::HandleTabClick, EC2CDrawerTab::Crew)
						[
							SNew(STextBlock).Text(FText::FromString(TEXT("Crew")))
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10)).ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
						]
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(2.f, 0.f))
					[
						SNew(SButton).ButtonColorAndOpacity(C2CColors::BtnSlate).ContentPadding(FMargin(8.f, 5.f))
						.OnClicked(this, &SC2CHudWidget::HandleTabClick, EC2CDrawerTab::Market)
						[
							SNew(STextBlock).Text(FText::FromString(TEXT("Market")))
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10)).ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
						]
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(2.f, 0.f))
					[
						SNew(SButton).ButtonColorAndOpacity(C2CColors::BtnSlate).ContentPadding(FMargin(8.f, 5.f))
						.OnClicked(this, &SC2CHudWidget::HandleTabClick, EC2CDrawerTab::TurfWars)
						[
							SNew(STextBlock).Text(FText::FromString(TEXT("Turf")))
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10)).ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
						]
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(2.f, 0.f))
					[
						SNew(SButton).ButtonColorAndOpacity(C2CColors::BtnSky).ContentPadding(FMargin(8.f, 5.f))
						.OnClicked(this, &SC2CHudWidget::HandleTabClick, EC2CDrawerTab::Help)
						[
							SNew(STextBlock).Text(FText::FromString(TEXT("? Help")))
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10)).ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
						]
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(2.f, 0.f))
					[
						SNew(SButton).ButtonColorAndOpacity(C2CColors::BtnAmber).ContentPadding(FMargin(8.f, 5.f))
						.OnClicked(this, &SC2CHudWidget::HandleTabClick, EC2CDrawerTab::Dev)
						[
							SNew(STextBlock).Text(FText::FromString(TEXT("DEV")))
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10)).ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
						]
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(2.f, 0.f))
					[
						SNew(SButton).ButtonColorAndOpacity(C2CColors::BtnSlate).ContentPadding(FMargin(7.f, 5.f))
						.OnClicked(this, &SC2CHudWidget::HandleFocusCam)
						[
							SNew(STextBlock).Text(FText::FromString(TEXT("Cam")))
							.Font(FCoreStyle::GetDefaultFontStyle("Regular", 10)).ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
						]
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(6.f, 0.f, 0.f, 0.f))
					[
						SNew(SButton).ButtonColorAndOpacity(C2CColors::BtnGreen).ContentPadding(FMargin(12.f, 6.f))
						.OnClicked(this, &SC2CHudWidget::HandleNextDay)
						[
							SNew(STextBlock).Text(FText::FromString(TEXT("NEXT DAY >")))
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10)).ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
						]
					]
				]
			]

			// Next Step Guide + Live Next-Day Forecast Strip
			+ SVerticalBox::Slot()
			.AutoHeight()
			.Padding(FMargin(0.f, 4.f, 0.f, 0.f))
			[
				SNew(SBorder)
				.BorderImage(White)
				.BorderBackgroundColor(FLinearColor(0.06f, 0.09f, 0.14f, 0.88f))
				.Padding(FMargin(12.f, 4.f))
				[
					SNew(SHorizontalBox)
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 8.f, 0.f))
					[
						SNew(STextBlock).Text(FText::FromString(TEXT("NEXT STEP:")))
						.Font(FCoreStyle::GetDefaultFontStyle("Bold", 9))
						.ColorAndOpacity(FSlateColor(C2CColors::CleanGold))
					]
					+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
					[
						SAssignNew(TxtNextGoal, STextBlock)
						.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9))
						.ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(14.f, 0.f, 0.f, 0.f))
					[
						SAssignNew(TxtForecast, STextBlock)
						.Font(FCoreStyle::GetDefaultFontStyle("Bold", 9))
						.ColorAndOpacity(FSlateColor(C2CColors::DirtyGreen))
					]
				]
			]

			// Victory Banner (only shown on win)
			+ SVerticalBox::Slot()
			.AutoHeight()
			.Padding(FMargin(0.f, 6.f, 0.f, 0.f))
			[
				SAssignNew(VictoryBanner, SBorder)
				.Visibility(EVisibility::Collapsed)
				.BorderImage(White)
				.BorderBackgroundColor(C2CColors::ToastOkBg)
				.Padding(FMargin(14.f, 8.f))
				[
					SNew(SHorizontalBox)
					+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
					[
						SNew(STextBlock)
						.Text(FText::FromString(TEXT("VICTORY! You own all 5 hubs and defeated all 4 rival syndicates!")))
						.Font(FCoreStyle::GetDefaultFontStyle("Bold", 12))
						.ColorAndOpacity(FSlateColor(C2CColors::DirtyGreen))
					]
					+ SHorizontalBox::Slot().AutoWidth()
					[
						MakeActionButton(TEXT("New Game"), C2CColors::BtnSky, [this]() {
							if (UC2CGameSubsystem* Sub = SubsystemPtr.Get()) Sub->StartNewGame();
						})
					]
				]
			]

			// Instant Toast Confirmation Banner
			+ SVerticalBox::Slot()
			.AutoHeight()
			.HAlign(HAlign_Center)
			.Padding(FMargin(0.f, 8.f, 0.f, 0.f))
			[
				SAssignNew(ToastBorder, SBorder)
				.Visibility(EVisibility::Collapsed)
				.BorderImage(White)
				.BorderBackgroundColor(C2CColors::ToastOkBg)
				.Padding(FMargin(14.f, 8.f))
				[
					SNew(SHorizontalBox)
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 10.f, 0.f))
					[
						SAssignNew(ToastTitle, STextBlock)
						.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10))
						.ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 12.f, 0.f))
					[
						SAssignNew(ToastMessage, STextBlock)
						.Font(FCoreStyle::GetDefaultFontStyle("Regular", 10))
						.ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
					[
						SNew(SButton)
						.ButtonColorAndOpacity(FLinearColor(0.f, 0.f, 0.f, 0.25f))
						.ContentPadding(FMargin(6.f, 2.f))
						.OnClicked(this, &SC2CHudWidget::HandleDismissToast)
						[
							SNew(STextBlock).Text(FText::FromString(TEXT("x")))
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 9))
							.ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
						]
					]
				]
			]
		]

		// Left Sidebar: Active Today (Queued Jobs)
		+ SOverlay::Slot()
		.HAlign(HAlign_Left)
		.VAlign(VAlign_Top)
		.Padding(FMargin(12.f, 108.f, 0.f, 0.f))
		[
			SNew(SBox)
			.WidthOverride(300.f)
			[
				SNew(SBorder)
				.BorderImage(White)
				.BorderBackgroundColor(C2CColors::PanelBg)
				.Padding(FMargin(10.f, 8.f))
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
						[
							SNew(STextBlock).Text(FText::FromString(TEXT("ACTIVE TODAY (QUEUED JOBS)")))
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 9))
							.ColorAndOpacity(FSlateColor(C2CColors::CleanGold))
						]
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
						[
							SAssignNew(TxtPendingBadge, STextBlock)
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 9))
							.ColorAndOpacity(FSlateColor(C2CColors::Sky))
						]
					]
					+ SVerticalBox::Slot().AutoHeight()
					[
						SAssignNew(QueuedJobsBox, SVerticalBox)
					]
				]
			]
		]

		// Center-Right Drawer Panel (Routes / Tiers / Crew / Market / Turf / Help)
		+ SOverlay::Slot()
		.HAlign(HAlign_Right)
		.VAlign(VAlign_Top)
		.Padding(FMargin(0.f, 108.f, 12.f, 12.f))
		[
			SAssignNew(DrawerBorder, SBorder)
			.Visibility(EVisibility::Collapsed)
			.BorderImage(White)
			.BorderBackgroundColor(C2CColors::PanelBg)
			.Padding(FMargin(14.f, 12.f))
			[
				SNew(SBox)
				.WidthOverride(500.f)
				.MaxDesiredHeight(520.f)
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
						[
							SAssignNew(DrawerTitle, STextBlock)
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 13))
							.ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
						]
						+ SHorizontalBox::Slot().AutoWidth()
						[
							MakeActionButton(TEXT("Close (Esc)"), C2CColors::BtnSlate, [this]() { CloseDrawer(); })
						]
					]
					+ SVerticalBox::Slot().FillHeight(1.f)
					[
						SNew(SScrollBox)
						+ SScrollBox::Slot()
						[
							SAssignNew(DrawerContentBox, SVerticalBox)
						]
					]
				]
			]
		]

		// Bottom-Right Collapsible Activity Feed
		+ SOverlay::Slot()
		.HAlign(HAlign_Right)
		.VAlign(VAlign_Bottom)
		.Padding(FMargin(0.f, 0.f, 12.f, 12.f))
		[
			SNew(SBox)
			.WidthOverride(420.f)
			[
				SNew(SBorder)
				.BorderImage(White)
				.BorderBackgroundColor(C2CColors::PanelBg)
				.Padding(FMargin(10.f, 6.f))
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
						[
							SNew(STextBlock).Text(FText::FromString(TEXT("RECENT ACTIVITY LOG")))
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 9))
							.ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
						]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(4.f, 0.f))
						[
							MakeActionButton(TEXT("Clear"), C2CColors::BtnSlate, [this]() {
								if (UC2CGameSubsystem* Sub = SubsystemPtr.Get()) Sub->ClearActivityLog();
							})
						]
						+ SHorizontalBox::Slot().AutoWidth()
						[
							SNew(SButton).ButtonColorAndOpacity(C2CColors::BtnSlate).ContentPadding(FMargin(6.f, 2.f))
							.OnClicked(this, &SC2CHudWidget::HandleToggleActivity)
							[
								SNew(STextBlock).Text(FText::FromString(TEXT("Show / Hide")))
								.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9))
								.ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
							]
						]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 4.f, 0.f, 0.f))
					[
						SAssignNew(ActivityContainer, SBorder)
						.BorderImage(White)
						.BorderBackgroundColor(FLinearColor(0.03f, 0.045f, 0.07f, 0.9f))
						.Padding(FMargin(6.f, 4.f))
						[
							SNew(SBox)
							.MaxDesiredHeight(115.f)
							[
								SNew(SScrollBox)
								+ SScrollBox::Slot()
								[
									SAssignNew(ActivityLogBox, SVerticalBox)
								]
							]
						]
					]
				]
			]
		]

		// Bottom-Left compact controls hint
		+ SOverlay::Slot()
		.HAlign(HAlign_Left)
		.VAlign(VAlign_Bottom)
		.Padding(FMargin(12.f, 0.f, 0.f, 12.f))
		[
			SNew(SBorder)
			.BorderImage(White)
			.BorderBackgroundColor(FLinearColor(0.055f, 0.075f, 0.11f, 0.80f))
			.Padding(FMargin(10.f, 5.f))
			[
				SNew(STextBlock)
				.Text(FText::FromString(TEXT("Hold Right-Click + WASD / Q-E to fly   |   F1/H: Help   |   F2: Dev   |   R: Cam   |   Esc: Close")))
				.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9))
				.ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
			]
		]
	];

	RefreshAll();
}

SC2CHudWidget::~SC2CHudWidget()
{
	if (UC2CGameSubsystem* Sub = SubsystemPtr.Get())
	{
		if (StateChangedHandle.IsValid()) Sub->OnStateChanged.Remove(StateChangedHandle);
		if (ToggleHelpHandle.IsValid()) Sub->OnToggleHelpRequested.Remove(ToggleHelpHandle);
		if (ToggleDevHandle.IsValid()) Sub->OnToggleDevRequested.Remove(ToggleDevHandle);
		if (CloseDrawerHandle.IsValid()) Sub->OnCloseDrawerRequested.Remove(CloseDrawerHandle);
	}
}

void SC2CHudWidget::Tick(const FGeometry& AllottedGeometry, const double InCurrentTime, const float InDeltaTime)
{
	SCompoundWidget::Tick(AllottedGeometry, InCurrentTime, InDeltaTime);

	// Smooth FPS readout (useful for standalone performance testing outside UE Editor)
	FpsAccumTime += InDeltaTime;
	FpsFrameCount += 1;
	if (FpsAccumTime >= 0.35 && TxtFps.IsValid())
	{
		const double Fps = FpsFrameCount / FpsAccumTime;
		const double Ms = Fps > 0.01 ? (1000.0 / Fps) : 0.0;
		TxtFps->SetText(FText::FromString(bShowFps
			? FString::Printf(TEXT("%.0f FPS (%.1f ms)"), Fps, Ms)
			: TEXT("FPS: Hidden")));
		FpsAccumTime = 0.0;
		FpsFrameCount = 0;
	}

	// Auto-expire toast banner
	if (UC2CGameSubsystem* Sub = SubsystemPtr.Get())
	{
		const FC2CToastState& Toast = Sub->GetToast();
		if (Toast.bVisible && FPlatformTime::Seconds() >= Toast.ExpiresAtSeconds && ToastBorder.IsValid())
		{
			Sub->DismissToast();
		}
	}
}

FReply SC2CHudWidget::HandleTabClick(EC2CDrawerTab Tab)
{
	if (ActiveTab == Tab)
	{
		CloseDrawer();
	}
	else
	{
		OpenTab(Tab);
	}
	return FReply::Handled();
}

void SC2CHudWidget::OpenTab(EC2CDrawerTab Tab)
{
	ActiveTab = Tab;
	bConfirmNewGame = false;
	RebuildDrawerContent();
}

void SC2CHudWidget::ToggleHelpTab()
{
	if (ActiveTab == EC2CDrawerTab::Help) CloseDrawer();
	else OpenTab(EC2CDrawerTab::Help);
}

void SC2CHudWidget::ToggleDevTab()
{
	if (ActiveTab == EC2CDrawerTab::Dev) CloseDrawer();
	else OpenTab(EC2CDrawerTab::Dev);
}

void SC2CHudWidget::CloseDrawer()
{
	ActiveTab = EC2CDrawerTab::None;
	bConfirmNewGame = false;
	if (DrawerBorder.IsValid())
	{
		DrawerBorder->SetVisibility(EVisibility::Collapsed);
	}
}

FReply SC2CHudWidget::HandleNextDay()
{
	if (UC2CGameSubsystem* Sub = SubsystemPtr.Get()) Sub->AdvanceDay();
	return FReply::Handled();
}

FReply SC2CHudWidget::HandleFocusCam()
{
	if (UC2CGameSubsystem* Sub = SubsystemPtr.Get()) Sub->FocusDioramaCamera();
	return FReply::Handled();
}

FReply SC2CHudWidget::HandleToggleFps()
{
	bShowFps = !bShowFps;
	return FReply::Handled();
}

FReply SC2CHudWidget::HandleToggleActivity()
{
	bShowActivity = !bShowActivity;
	if (ActivityContainer.IsValid())
	{
		ActivityContainer->SetVisibility(bShowActivity ? EVisibility::Visible : EVisibility::Collapsed);
	}
	return FReply::Handled();
}

FReply SC2CHudWidget::HandleDismissToast()
{
	if (UC2CGameSubsystem* Sub = SubsystemPtr.Get()) Sub->DismissToast();
	return FReply::Handled();
}

void SC2CHudWidget::RefreshAll()
{
	UC2CGameSubsystem* Sub = SubsystemPtr.Get();
	if (!Sub) return;

	const FC2CGameState& St = Sub->GetState();
	const FC2CPropertyDef& Active = Sub->GetActiveProperty();
	const FC2CDayForecast Fc = Sub->ComputeDayForecast();

	if (TxtProperty.IsValid()) TxtProperty->SetText(FText::FromString(FString::Printf(TEXT("%s (T%d)"), *Active.DisplayName, Active.Tier)));
	if (TxtDirtyCash.IsValid()) TxtDirtyCash->SetText(FText::FromString(FString::Printf(TEXT("DIRTY: %s"), *UC2CGameSubsystem::FormatMoney(St.CashDirty))));
	if (TxtCleanCash.IsValid()) TxtCleanCash->SetText(FText::FromString(FString::Printf(TEXT("CLEAN: %s"), *UC2CGameSubsystem::FormatMoney(St.CashClean))));
	if (TxtStash.IsValid()) TxtStash->SetText(FText::FromString(FString::Printf(TEXT("STASH: %d/%d"), St.StashUnits, Sub->GetTotalStashCapacity())));
	if (TxtRepWeapons.IsValid()) TxtRepWeapons->SetText(FText::FromString(FString::Printf(TEXT("REP %d  |  PWR %.0f"), St.Reputation, Sub->GetPlayerTurfPower())));
	if (TxtHeatLabel.IsValid()) TxtHeatLabel->SetText(FText::FromString(FString::Printf(TEXT("HEAT %.0f%%"), St.Heat)));
	if (TxtDay.IsValid()) TxtDay->SetText(FText::FromString(FString::Printf(TEXT("DAY %d"), St.Day)));
	if (TxtNextGoal.IsValid()) TxtNextGoal->SetText(FText::FromString(Sub->GetNextGoalText()));

	if (TxtForecast.IsValid())
	{
		FString ForecastStr = FString::Printf(
			TEXT("NEXT DAY EST: +%s dirty | +%d stash | %+.1f heat%s"),
			*UC2CGameSubsystem::FormatMoney(Fc.PendingRouteDirtyCash),
			Fc.ProducedStash,
			Fc.NetHeatDelta,
			Fc.bRaidRisk ? TEXT(" [RAID RISK!]") : TEXT(""));
		TxtForecast->SetText(FText::FromString(ForecastStr));
		TxtForecast->SetColorAndOpacity(FSlateColor(Fc.bRaidRisk ? C2CColors::DangerRed : (Fc.PendingRouteDirtyCash > 0 ? C2CColors::DirtyGreen : C2CColors::TextMuted)));
	}

	if (VictoryBanner.IsValid())
	{
		VictoryBanner->SetVisibility(St.bVictory ? EVisibility::Visible : EVisibility::Collapsed);
	}

	RebuildHeatSegments();
	RebuildToast();
	RebuildQueuedJobs();
	RebuildActivityLog();
	if (ActiveTab != EC2CDrawerTab::None)
	{
		RebuildDrawerContent();
	}
}

void SC2CHudWidget::RebuildHeatSegments()
{
	if (!HeatBarBox.IsValid()) return;
	HeatBarBox->ClearChildren();
	UC2CGameSubsystem* Sub = SubsystemPtr.Get();
	const int32 Lit = Sub ? Sub->GetHeatSegments() : 1;
	const FSlateBrush* White = FCoreStyle::Get().GetBrush("WhiteBrush");

	for (int32 i = 0; i < 8; ++i)
	{
		FLinearColor Col = C2CColors::Border;
		if (i < Lit)
		{
			if (i < 3) Col = C2CColors::Sky;
			else if (i < 6) Col = C2CColors::HeatMid;
			else Col = C2CColors::DangerRed;
		}
		HeatBarBox->AddSlot()
		.AutoWidth()
		.Padding(FMargin(1.5f, 0.f))
		[
			SNew(SBox)
			.WidthOverride(9.f)
			.HeightOverride(12.f)
			[
				SNew(SBorder)
				.BorderImage(White)
				.BorderBackgroundColor(Col)
			]
		];
	}
}

void SC2CHudWidget::RebuildToast()
{
	UC2CGameSubsystem* Sub = SubsystemPtr.Get();
	if (!Sub || !ToastBorder.IsValid()) return;
	const FC2CToastState& Toast = Sub->GetToast();
	if (!Toast.bVisible)
	{
		ToastBorder->SetVisibility(EVisibility::Collapsed);
		return;
	}

	FLinearColor Bg = C2CColors::ToastInfoBg;
	if (Toast.Tone == EC2CToastTone::Success) Bg = C2CColors::ToastOkBg;
	else if (Toast.Tone == EC2CToastTone::Warning) Bg = C2CColors::ToastWarnBg;
	else if (Toast.Tone == EC2CToastTone::Error) Bg = C2CColors::ToastErrBg;

	ToastBorder->SetBorderBackgroundColor(Bg);
	ToastBorder->SetVisibility(EVisibility::Visible);
	if (ToastTitle.IsValid()) ToastTitle->SetText(FText::FromString(FString::Printf(TEXT("[%s]"), *Toast.Title)));
	if (ToastMessage.IsValid()) ToastMessage->SetText(FText::FromString(Toast.Message));
}

void SC2CHudWidget::RebuildQueuedJobs()
{
	if (!QueuedJobsBox.IsValid()) return;
	QueuedJobsBox->ClearChildren();
	UC2CGameSubsystem* Sub = SubsystemPtr.Get();
	if (!Sub) return;

	const TArray<FC2CQueuedJob>& Jobs = Sub->GetState().QueuedJobs;
	if (TxtPendingBadge.IsValid())
	{
		TxtPendingBadge->SetText(FText::FromString(FString::Printf(TEXT("%d pending"), Jobs.Num())));
	}

	if (Jobs.Num() == 0)
	{
		QueuedJobsBox->AddSlot().AutoHeight()
		[
			SNew(STextBlock)
			.AutoWrapText(true)
			.Text(FText::FromString(TEXT("Nothing queued yet. Open Routes -> Queue Run to set a job for today and see it live here before pressing Next Day.")))
			.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9))
			.ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
		];
		return;
	}

	const FSlateBrush* White = FCoreStyle::Get().GetBrush("WhiteBrush");
	for (const FC2CQueuedJob& Job : Jobs)
	{
		const FString JobIdCopy = Job.JobId;
		QueuedJobsBox->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 5.f))
		[
			SNew(SBorder)
			.BorderImage(White)
			.BorderBackgroundColor(C2CColors::CardBg)
			.Padding(FMargin(8.f, 5.f))
			[
				SNew(SHorizontalBox)
				+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(STextBlock)
						.Text(FText::FromString(FString::Printf(TEXT("[PENDING] %d x %s"), Job.Units, *Job.Label)))
						.Font(FCoreStyle::GetDefaultFontStyle("Bold", 9))
						.ColorAndOpacity(FSlateColor(C2CColors::CleanGold))
						.AutoWrapText(true)
					]
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(STextBlock)
						.Text(FText::FromString(FString::Printf(TEXT("Resolves Next Day: +%s dirty | +%.1f heat"), *UC2CGameSubsystem::FormatMoney(Job.EstimatedDirtyCash), Job.EstimatedHeat)))
						.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9))
						.ColorAndOpacity(FSlateColor(C2CColors::DirtyGreen))
					]
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(6.f, 0.f, 0.f, 0.f))
				[
					MakeActionButton(TEXT("Undo"), C2CColors::BtnRed, [this, JobIdCopy]() {
						if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->CancelQueuedJob(JobIdCopy);
					})
				]
			]
		];
	}
}

void SC2CHudWidget::RebuildActivityLog()
{
	if (!ActivityLogBox.IsValid()) return;
	ActivityLogBox->ClearChildren();
	UC2CGameSubsystem* Sub = SubsystemPtr.Get();
	if (!Sub) return;

	const TArray<FC2CActivityEntry>& Log = Sub->GetState().ActivityLog;
	if (Log.Num() == 0)
	{
		ActivityLogBox->AddSlot().AutoHeight()
		[
			SNew(STextBlock).Text(FText::FromString(TEXT("No events yet.")))
			.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9))
			.ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
		];
		return;
	}

	for (const FC2CActivityEntry& E : Log)
	{
		ActivityLogBox->AddSlot().AutoHeight().Padding(FMargin(0.f, 1.f))
		[
			SNew(STextBlock)
			.AutoWrapText(true)
			.Text(FText::FromString(FString::Printf(TEXT("[D%d %s] %s"), E.Day, *E.TimeLabel, *E.Message)))
			.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9))
			.ColorAndOpacity(FSlateColor(ToneToColor(E.Tone)))
		];
	}
}

void SC2CHudWidget::RebuildDrawerContent()
{
	UC2CGameSubsystem* Sub = SubsystemPtr.Get();
	if (!Sub || !DrawerBorder.IsValid() || !DrawerContentBox.IsValid()) return;

	if (ActiveTab == EC2CDrawerTab::None)
	{
		DrawerBorder->SetVisibility(EVisibility::Collapsed);
		return;
	}

	DrawerBorder->SetVisibility(EVisibility::Visible);
	DrawerContentBox->ClearChildren();

	switch (ActiveTab)
	{
	case EC2CDrawerTab::Routes:
		DrawerTitle->SetText(FText::FromString(TEXT("SMUGGLING ROUTES — Queue Jobs for Today")));
		DrawerContentBox->AddSlot().AutoHeight()[ BuildRoutesPanel(Sub) ];
		break;
	case EC2CDrawerTab::Properties:
		DrawerTitle->SetText(FText::FromString(TEXT("PROPERTIES & TIERS (1 to 5)")));
		DrawerContentBox->AddSlot().AutoHeight()[ BuildPropertiesPanel(Sub) ];
		break;
	case EC2CDrawerTab::Crew:
		DrawerTitle->SetText(FText::FromString(TEXT("CREW & RECRUITS")));
		DrawerContentBox->AddSlot().AutoHeight()[ BuildCrewPanel(Sub) ];
		break;
	case EC2CDrawerTab::Market:
		DrawerTitle->SetText(FText::FromString(TEXT("BLACK MARKET — Vehicles & Weapons")));
		DrawerContentBox->AddSlot().AutoHeight()[ BuildMarketPanel(Sub) ];
		break;
	case EC2CDrawerTab::TurfWars:
		DrawerTitle->SetText(FText::FromString(TEXT("TURF WARS — Defeat All 4 Syndicates")));
		DrawerContentBox->AddSlot().AutoHeight()[ BuildTurfWarsPanel(Sub) ];
		break;
	case EC2CDrawerTab::Help:
		DrawerTitle->SetText(FText::FromString(TEXT("? HELP — How to Play Couch to Cartel")));
		DrawerContentBox->AddSlot().AutoHeight()[ BuildHelpPanel(Sub) ];
		break;
	case EC2CDrawerTab::Dev:
		DrawerTitle->SetText(FText::FromString(TEXT("DEV PANEL (F2) — Testing, Cheats & Diagnostics")));
		DrawerContentBox->AddSlot().AutoHeight()[ BuildDevPanel(Sub) ];
		break;
	default:
		break;
	}
}

TSharedRef<SWidget> SC2CHudWidget::MakeSectionHeader(const FString& Title, const FString& Subtitle)
{
	return SNew(SVerticalBox)
		+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 2.f))
		[
			SNew(STextBlock).Text(FText::FromString(Title))
			.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10))
			.ColorAndOpacity(FSlateColor(C2CColors::Sky))
		]
		+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
		[
			SNew(STextBlock).Text(FText::FromString(Subtitle)).AutoWrapText(true)
			.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9))
			.ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
		];
}

TSharedRef<SWidget> SC2CHudWidget::MakeBadge(const FString& Text, const FLinearColor& Bg, const FLinearColor& Fg)
{
	return SNew(SBorder)
		.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
		.BorderBackgroundColor(Bg)
		.Padding(FMargin(6.f, 2.f))
		[
			SNew(STextBlock).Text(FText::FromString(Text))
			.Font(FCoreStyle::GetDefaultFontStyle("Bold", 8))
			.ColorAndOpacity(FSlateColor(Fg))
		];
}

TSharedRef<SWidget> SC2CHudWidget::MakeActionButton(const FString& Label, const FLinearColor& Color, TFunction<void()> OnPress, bool bEnabled)
{
	return SNew(SButton)
		.IsEnabled(bEnabled)
		.ButtonColorAndOpacity(bEnabled ? Color : FLinearColor(0.12f, 0.14f, 0.18f, 0.6f))
		.ContentPadding(FMargin(9.f, 4.f))
		.OnClicked_Lambda([OnPress]() -> FReply {
			if (OnPress) OnPress();
			return FReply::Handled();
		})
		[
			SNew(STextBlock).Text(FText::FromString(Label))
			.Font(FCoreStyle::GetDefaultFontStyle("Bold", 9))
			.ColorAndOpacity(FSlateColor(bEnabled ? C2CColors::TextPrimary : C2CColors::TextMuted))
		];
}

TSharedRef<SWidget> SC2CHudWidget::BuildRoutesPanel(UC2CGameSubsystem* Sub)
{
	TSharedRef<SVerticalBox> Box = SNew(SVerticalBox);
	const FC2CGameState& St = Sub->GetState();
	const FSlateBrush* White = FCoreStyle::Get().GetBrush("WhiteBrush");

	Box->AddSlot().AutoHeight()
	[
		MakeSectionHeader(
			TEXT("Queue stash shipments for today"),
			TEXT("Restock stash anytime with Dirty Cash below (or wait for daily production). Queue runs here, then click NEXT DAY to collect Dirty Cash and update heat."))
	];

	const int32 StashCap = Sub->GetTotalStashCapacity();
	Box->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
	[
		SNew(SBorder).BorderImage(White).BorderBackgroundColor(FLinearColor(0.06f, 0.14f, 0.10f, 0.96f)).Padding(FMargin(10.f, 8.f))
		[
			SNew(SHorizontalBox)
			+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
			[
				SNew(SVerticalBox)
				+ SVerticalBox::Slot().AutoHeight()
				[
					SNew(STextBlock).Text(FText::FromString(FString::Printf(TEXT("Supplier Re-Up (Stash: %d / %d)"), St.StashUnits, StashCap)))
					.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10)).ColorAndOpacity(FSlateColor(C2CColors::DirtyGreen))
				]
				+ SVerticalBox::Slot().AutoHeight()
				[
					SNew(STextBlock).Text(FText::FromString(TEXT("Buy wholesale stock with Dirty Cash so you never run out between days (+1.0 heat).")))
					.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9)).ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
				]
			]
			+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(6.f, 0.f))
			[
				MakeActionButton(TEXT("+10 ($350 Dirty)"), C2CColors::BtnGreen, [this]() {
					if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->BuyStashSupply(10, 350);
				}, St.CashDirty >= 350 && St.StashUnits < StashCap)
			]
			+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
			[
				MakeActionButton(TEXT("+25 ($800 Dirty)"), C2CColors::BtnGreen, [this]() {
					if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->BuyStashSupply(25, 800);
				}, St.CashDirty >= 800 && St.StashUnits < StashCap)
			]
		]
	];

	for (const FC2CRouteDef& R : Sub->GetRoutes())
	{
		const FString RouteIdCopy = R.Id;
		const bool bLockedBoat = R.bRequiresBoat && !St.bOwnsBoat;
		const bool bLockedPlane = R.bRequiresPlane && !St.bOwnsPlane;
		const bool bLockedRep = St.Reputation < R.MinRep;
		const bool bUnlocked = !bLockedBoat && !bLockedPlane && !bLockedRep;
		const int32 QueuedUnits = Sub->CountQueuedUnitsForRoute(R.Id);

		FString ReqText = TEXT("Ready");
		if (bLockedBoat) ReqText = TEXT("LOCKED — Buy Boat ($12k Clean)");
		else if (bLockedPlane) ReqText = TEXT("LOCKED — Buy Plane ($85k Clean)");
		else if (bLockedRep) ReqText = FString::Printf(TEXT("LOCKED — Need Rep %d"), R.MinRep);

		const int32 Est10 = FMath::RoundToInt(10.0 * 95.0 * R.SellPriceMultiplier);

		Box->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
		[
			SNew(SBorder).BorderImage(White).BorderBackgroundColor(C2CColors::CardBg).Padding(FMargin(10.f, 8.f))
			[
				SNew(SVerticalBox)
				+ SVerticalBox::Slot().AutoHeight()
				[
					SNew(SHorizontalBox)
					+ SHorizontalBox::Slot().FillWidth(1.f)
					[
						SNew(STextBlock).Text(FText::FromString(R.DisplayName))
						.Font(FCoreStyle::GetDefaultFontStyle("Bold", 11))
						.ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
					]
					+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(4.f, 0.f))
					[
						MakeBadge(bUnlocked ? TEXT("UNLOCKED") : TEXT("LOCKED"), bUnlocked ? C2CColors::BtnGreen : C2CColors::BtnRed, C2CColors::TextPrimary)
					]
					+ SHorizontalBox::Slot().AutoWidth()
					[
						MakeBadge(FString::Printf(TEXT("QUEUED: %d"), QueuedUnits), QueuedUnits > 0 ? C2CColors::BtnAmber : C2CColors::Border, C2CColors::TextPrimary)
					]
				]
				+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 3.f, 0.f, 6.f))
				[
					SNew(STextBlock)
					.Text(FText::FromString(FString::Printf(TEXT("Payout x%.2f (10u = %s dirty)  |  Heat +%.1f/run  |  %s"), R.SellPriceMultiplier, *UC2CGameSubsystem::FormatMoney(Est10), R.RiskRating * 0.14, *ReqText)))
					.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9))
					.ColorAndOpacity(FSlateColor(bUnlocked ? C2CColors::TextMuted : C2CColors::CleanGold))
				]
				+ SVerticalBox::Slot().AutoHeight()
				[
					SNew(SHorizontalBox)
					+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
					[
						MakeActionButton(TEXT("Queue 5"), C2CColors::BtnGreen, [this, RouteIdCopy]() {
							if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->QueueRouteJob(RouteIdCopy, 5);
						}, bUnlocked && St.StashUnits >= 5)
					]
					+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
					[
						MakeActionButton(TEXT("Queue 10"), C2CColors::BtnGreen, [this, RouteIdCopy]() {
							if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->QueueRouteJob(RouteIdCopy, 10);
						}, bUnlocked && St.StashUnits >= 10)
					]
					+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
					[
						MakeActionButton(TEXT("Queue 25"), C2CColors::BtnGreen, [this, RouteIdCopy]() {
							if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->QueueRouteJob(RouteIdCopy, 25);
						}, bUnlocked && St.StashUnits >= 25)
					]
					+ SHorizontalBox::Slot().AutoWidth()
					[
						MakeActionButton(TEXT("Queue All"), C2CColors::BtnAmber, [this, RouteIdCopy]() {
							if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->QueueRouteJob(RouteIdCopy, S->GetState().StashUnits);
						}, bUnlocked && St.StashUnits >= 1)
					]
				]
			]
		];
	}
	return Box;
}

TSharedRef<SWidget> SC2CHudWidget::BuildPropertiesPanel(UC2CGameSubsystem* Sub)
{
	TSharedRef<SVerticalBox> Box = SNew(SVerticalBox);
	const FC2CGameState& St = Sub->GetState();
	const FSlateBrush* White = FCoreStyle::Get().GetBrush("WhiteBrush");

	Box->AddSlot().AutoHeight()
	[
		MakeSectionHeader(
			TEXT("Expand from Friend's Couch to the Mansion"),
			TEXT("Owned hubs all work together every day (production, laundering, heat cooling). Switching travels to that 3D map without losing progress."))
	];

	for (const FC2CPropertyDef& P : Sub->GetProperties())
	{
		const FString PropIdCopy = P.PropertyId;
		const bool bOwned = Sub->IsPropertyOwned(P.PropertyId);
		const bool bActive = St.ActivePropertyId == P.PropertyId;
		const bool bCanAfford = St.CashDirty >= P.DirtyCost && St.CashClean >= P.CleanCost;

		Box->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
		[
			SNew(SBorder).BorderImage(White).BorderBackgroundColor(C2CColors::CardBg).Padding(FMargin(10.f, 8.f))
			[
				SNew(SHorizontalBox)
				+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[
							SNew(STextBlock).Text(FText::FromString(FString::Printf(TEXT("T%d — %s"), P.Tier, *P.DisplayName)))
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 11))
							.ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
						]
						+ SHorizontalBox::Slot().AutoWidth()
						[
							bActive ? MakeBadge(TEXT("ACTIVE"), C2CColors::BtnSky, C2CColors::TextPrimary)
								: (bOwned ? MakeBadge(TEXT("OWNED"), C2CColors::BtnGreen, C2CColors::TextPrimary)
									: MakeBadge(TEXT("FOR SALE"), C2CColors::Border, C2CColors::TextMuted))
						]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 2.f, 0.f, 0.f))
					[
						SNew(STextBlock)
						.Text(FText::FromString(FString::Printf(TEXT("%s  |  Stash +%d  |  Cost: %s dirty + %s clean"), *P.RoleHint, P.StashCapacity, *UC2CGameSubsystem::FormatMoney(P.DirtyCost), *UC2CGameSubsystem::FormatMoney(P.CleanCost))))
						.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9))
						.ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
						.AutoWrapText(true)
					]
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(8.f, 0.f, 0.f, 0.f))
				[
					bActive
						? MakeActionButton(TEXT("Here"), C2CColors::BtnSlate, nullptr, false)
						: MakeActionButton(
							bOwned ? TEXT("Visit Hub") : TEXT("Buy & Move"),
							bOwned ? C2CColors::BtnSky : C2CColors::BtnGreen,
							[this, PropIdCopy]() {
								if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->BuyOrSwitchProperty(PropIdCopy);
							},
							bOwned || bCanAfford)
				]
			]
		];
	}
	return Box;
}

TSharedRef<SWidget> SC2CHudWidget::BuildCrewPanel(UC2CGameSubsystem* Sub)
{
	TSharedRef<SVerticalBox> Box = SNew(SVerticalBox);
	const FC2CGameState& St = Sub->GetState();
	const FSlateBrush* White = FCoreStyle::Get().GetBrush("WhiteBrush");

	Box->AddSlot().AutoHeight()
	[
		MakeSectionHeader(
			TEXT("Your Crew & Available Recruits"),
			TEXT("Crew raise your Turf War power and staff your hubs. Wages are deducted each day (clean cash first)."))
	];

	for (const FC2CRecruitState& R : St.Recruits)
	{
		const FString RecIdCopy = R.Id;
		const FC2CPropertyDef* AssignedProp = Sub->FindProperty(R.AssignedPropertyId);
		const FString AssignedName = AssignedProp ? AssignedProp->DisplayName : TEXT("Unassigned");

		Box->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
		[
			SNew(SBorder).BorderImage(White).BorderBackgroundColor(C2CColors::CardBg).Padding(FMargin(10.f, 7.f))
			[
				SNew(SHorizontalBox)
				+ SHorizontalBox::Slot().FillWidth(1.f)
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(STextBlock).Text(FText::FromString(FString::Printf(TEXT("%s (\"%s\") — %s"), *R.DisplayName, *R.Alias, *R.Perk)))
						.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10)).ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
					]
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(STextBlock).Text(FText::FromString(FString::Printf(TEXT("Hub: %s  |  Wage: %s/day  |  Muscle %d / Stealth %d / Neg %d"), *AssignedName, *UC2CGameSubsystem::FormatMoney(R.DailyWage), R.Muscle, R.Stealth, R.Negotiation)))
						.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9)).ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
					]
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
				[
					MakeActionButton(TEXT("Reassign"), C2CColors::BtnSky, [this, RecIdCopy]() {
						if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->CycleRecruitAssignment(RecIdCopy);
					})
				]
			]
		];
	}

	Box->AddSlot().AutoHeight().Padding(FMargin(0.f, 8.f, 0.f, 4.f))
	[
		SNew(STextBlock).Text(FText::FromString(TEXT("AVAILABLE TO HIRE")))
		.Font(FCoreStyle::GetDefaultFontStyle("Bold", 9)).ColorAndOpacity(FSlateColor(C2CColors::CleanGold))
	];

	for (const FC2CRecruitState& Cand : Sub->GetRecruitPool())
	{
		if (Sub->IsRecruitHired(Cand.Id)) continue;
		const FString CandIdCopy = Cand.Id;
		const bool bCanHire = St.CashClean >= Cand.HireCost;
		Box->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
		[
			SNew(SBorder).BorderImage(White).BorderBackgroundColor(C2CColors::CardBg).Padding(FMargin(10.f, 7.f))
			[
				SNew(SHorizontalBox)
				+ SHorizontalBox::Slot().FillWidth(1.f)
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(STextBlock).Text(FText::FromString(FString::Printf(TEXT("%s (\"%s\") — %s"), *Cand.DisplayName, *Cand.Alias, *Cand.Perk)))
						.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10)).ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
					]
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(STextBlock).Text(FText::FromString(FString::Printf(TEXT("Hire: %s Clean  |  Wage: %s/day  |  M %d / S %d / N %d"), *UC2CGameSubsystem::FormatMoney(Cand.HireCost), *UC2CGameSubsystem::FormatMoney(Cand.DailyWage), Cand.Muscle, Cand.Stealth, Cand.Negotiation)))
						.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9)).ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
					]
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
				[
					MakeActionButton(TEXT("Hire"), C2CColors::BtnGreen, [this, CandIdCopy]() {
						if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->HireRecruit(CandIdCopy);
					}, bCanHire)
				]
			]
		];
	}
	return Box;
}

TSharedRef<SWidget> SC2CHudWidget::BuildMarketPanel(UC2CGameSubsystem* Sub)
{
	TSharedRef<SVerticalBox> Box = SNew(SVerticalBox);
	const FC2CGameState& St = Sub->GetState();
	const FSlateBrush* White = FCoreStyle::Get().GetBrush("WhiteBrush");

	Box->AddSlot().AutoHeight()
	[
		MakeSectionHeader(
			TEXT("Street Exchange, Vehicles & Weapons"),
			TEXT("Use Street Exchange to turn Dirty Cash into Clean Cash right away (30% fee) so you can buy T2 Downtown Laundromat (drops fee to 12% & automates daily)."))
	];

	// Street Exchange laundering card (fixes T1 -> T2 Clean Cash soft-lock)
	Box->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
	[
		SNew(SBorder).BorderImage(White).BorderBackgroundColor(FLinearColor(0.14f, 0.11f, 0.04f, 0.96f)).Padding(FMargin(10.f, 8.f))
		[
			SNew(SVerticalBox)
			+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 3.f))
			[
				SNew(STextBlock).Text(FText::FromString(TEXT("Street Exchange — Clean Cash Now (30% fee, +2 heat)")))
				.Font(FCoreStyle::GetDefaultFontStyle("Bold", 11)).ColorAndOpacity(FSlateColor(C2CColors::CleanGold))
			]
			+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
			[
				SNew(STextBlock).Text(FText::FromString(TEXT("Swap Dirty Cash for Clean Cash immediately before owning T2 Laundromat.")))
				.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9)).ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
			]
			+ SVerticalBox::Slot().AutoHeight()
			[
				SNew(SHorizontalBox)
				+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
				[
					MakeActionButton(TEXT("$1k -> $700"), C2CColors::BtnAmber, [this]() {
						if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->StreetLaunderCash(1000);
					}, St.CashDirty >= 1000)
				]
				+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
				[
					MakeActionButton(TEXT("$5k -> $3.5k"), C2CColors::BtnAmber, [this]() {
						if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->StreetLaunderCash(5000);
					}, St.CashDirty >= 5000)
				]
				+ SHorizontalBox::Slot().AutoWidth()
				[
					MakeActionButton(TEXT("$10k -> $7k"), C2CColors::BtnAmber, [this]() {
						if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->StreetLaunderCash(10000);
					}, St.CashDirty >= 10000)
				]
			]
		]
	];

	auto AddItem = [&](const FString& Title, const FString& Desc, const FString& BtnText, bool bOwned, bool bCanBuy, TFunction<void()> OnBuy) {
		Box->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
		[
			SNew(SBorder).BorderImage(White).BorderBackgroundColor(C2CColors::CardBg).Padding(FMargin(10.f, 8.f))
			[
				SNew(SHorizontalBox)
				+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(STextBlock).Text(FText::FromString(Title))
						.Font(FCoreStyle::GetDefaultFontStyle("Bold", 11)).ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
					]
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(STextBlock).Text(FText::FromString(Desc)).AutoWrapText(true)
						.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9)).ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
					]
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(8.f, 0.f, 0.f, 0.f))
				[
					MakeActionButton(bOwned ? TEXT("OWNED") : BtnText, bOwned ? C2CColors::BtnSlate : C2CColors::BtnGreen, OnBuy, !bOwned && bCanBuy)
				]
			]
		];
	};

	AddItem(
		TEXT("Smuggling Boat"),
		TEXT("$12,000 Clean Cash — Unlocks Saltmarsh Cove Sea route (x1.85 payout, +6 Rep)."),
		TEXT("Buy Boat"),
		St.bOwnsBoat,
		St.CashClean >= UC2CGameSubsystem::BoatCostClean,
		[this]() { if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->BuyVehicle(TEXT("boat")); });

	AddItem(
		TEXT("Smuggling Plane"),
		TEXT("$85,000 Clean Cash — Unlocks Villa Veridian Air route (x2.65 payout, +14 Rep)."),
		TEXT("Buy Plane"),
		St.bOwnsPlane,
		St.CashClean >= UC2CGameSubsystem::PlaneCostClean,
		[this]() { if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->BuyVehicle(TEXT("plane")); });

	AddItem(
		FString::Printf(TEXT("Weapon Crate (%d / %d stocked)"), St.OwnedWeapons, UC2CGameSubsystem::MaxWeapons),
		TEXT("$2,500 Dirty Cash — Instantly grants +10 Turf Power (+2.5 heat)."),
		TEXT("Buy Crate"),
		St.OwnedWeapons >= UC2CGameSubsystem::MaxWeapons,
		St.CashDirty >= UC2CGameSubsystem::WeaponCostDirty,
		[this]() { if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->BuyWeapon(); });

	return Box;
}

TSharedRef<SWidget> SC2CHudWidget::BuildTurfWarsPanel(UC2CGameSubsystem* Sub)
{
	TSharedRef<SVerticalBox> Box = SNew(SVerticalBox);
	const double MyPower = Sub->GetPlayerTurfPower();
	const FSlateBrush* White = FCoreStyle::Get().GetBrush("WhiteBrush");

	Box->AddSlot().AutoHeight()
	[
		MakeSectionHeader(
			FString::Printf(TEXT("Your Current Turf Power: %.0f"), MyPower),
			TEXT("Power = Crew stats + (Weapons x 10) + (Rep x 0.6). Defeat all 4 syndicates AND own T5 Mansion to win!"))
	];

	for (const FC2CRivalDef& Rv : Sub->GetRivals())
	{
		const FString RivalIdCopy = Rv.Id;
		const bool bDefeated = Sub->IsRivalDefeated(Rv.Id);
		const bool bLikelyWin = MyPower >= Rv.BasePower;
		const int32 Payout = FMath::RoundToInt(Rv.BasePower * 160.0);

		Box->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
		[
			SNew(SBorder).BorderImage(White).BorderBackgroundColor(C2CColors::CardBg).Padding(FMargin(10.f, 8.f))
			[
				SNew(SHorizontalBox)
				+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[
							SNew(STextBlock).Text(FText::FromString(FString::Printf(TEXT("%s (%s)"), *Rv.SyndicateName, *Rv.BossName)))
							.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10)).ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
						]
						+ SHorizontalBox::Slot().AutoWidth()
						[
							bDefeated ? MakeBadge(TEXT("DEFEATED"), C2CColors::BtnGreen, C2CColors::TextPrimary)
								: MakeBadge(bLikelyWin ? TEXT("WIN LIKELY") : TEXT("TOO STRONG"), bLikelyWin ? C2CColors::BtnGreen : C2CColors::BtnRed, C2CColors::TextPrimary)
						]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 2.f, 0.f, 0.f))
					[
						SNew(STextBlock)
						.Text(FText::FromString(FString::Printf(TEXT("Rival Power: %.0f vs Your %.0f  |  Win Reward: +%s dirty & +12 Rep"), Rv.BasePower, MyPower, *UC2CGameSubsystem::FormatMoney(Payout))))
						.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9)).ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
					]
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(8.f, 0.f, 0.f, 0.f))
				[
					MakeActionButton(bDefeated ? TEXT("Won") : TEXT("Attack"), bLikelyWin ? C2CColors::BtnGreen : C2CColors::BtnAmber, [this, RivalIdCopy]() {
						if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->ResolveTurfWar(RivalIdCopy);
					}, !bDefeated)
				]
			]
		];
	}
	return Box;
}

TSharedRef<SWidget> SC2CHudWidget::BuildHelpPanel(UC2CGameSubsystem* Sub)
{
	TSharedRef<SVerticalBox> Box = SNew(SVerticalBox);
	const FSlateBrush* White = FCoreStyle::Get().GetBrush("WhiteBrush");

	auto AddGuideCard = [&](const FString& Title, const FString& Body, const FLinearColor& TitleColor) {
		Box->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
		[
			SNew(SBorder).BorderImage(White).BorderBackgroundColor(C2CColors::CardBg).Padding(FMargin(10.f, 8.f))
			[
				SNew(SVerticalBox)
				+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 3.f))
				[
					SNew(STextBlock).Text(FText::FromString(Title))
					.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10)).ColorAndOpacity(FSlateColor(TitleColor))
				]
				+ SVerticalBox::Slot().AutoHeight()
				[
					SNew(STextBlock).Text(FText::FromString(Body)).AutoWrapText(true)
					.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9)).ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
				]
			]
		];
	};

	AddGuideCard(
		TEXT("1. YOUR GOAL (HOW TO WIN)"),
		TEXT("Build your empire from Tier 1 (Friend's Couch) all the way to Tier 5 (Fortified Hillside Mansion), AND defeat all 4 rival syndicates inside Turf Wars. Follow the gold NEXT STEP bar at the top anytime you're unsure."),
		C2CColors::CleanGold);

	AddGuideCard(
		TEXT("2. FIRST 60 SECONDS"),
		TEXT("- Click Routes -> Queue 10 on Local Street.\n- Watch it appear immediately under ACTIVE TODAY (left) with a PENDING payout preview.\n- Click NEXT DAY > (green button, top right) to finish the day and collect Dirty Cash.\n- Repeat and buy Weapons (Market) or save Clean Cash for T2 Downtown Laundromat (cleans Dirty Cash automatically every day!)."),
		C2CColors::DirtyGreen);

	AddGuideCard(
		TEXT("3. IMMEDIATE FEEDBACK & QUEUED JOBS"),
		TEXT("Actions like buying Weapons, Vehicles, Hubs, Crew, or fighting Turf Wars happen INSTANTLY and pop a toast banner at the top.\n\nSmuggling Routes are queued in ACTIVE TODAY (left) so you can review or Undo them before clicking NEXT DAY >. The NEXT DAY EST readout at the top previews your cash, stash, and heat change before you advance."),
		C2CColors::Sky);

	AddGuideCard(
		TEXT("4. DIRTY CASH, CLEAN CASH & HEAT"),
		TEXT("- DIRTY CASH (green): Earned from Routes & Turf Wars. Buys Weapons and pays part of T3-T5 hubs.\n- CLEAN CASH (gold): Laundered daily by T2 Laundromat, T4 Warehouse, and T5 Mansion. Buys Boat, Plane, Crew, and hubs.\n- HEAT (8-bar meter): Increases with Routes, Weapons, and Turf Wars. At 80%+, a Police Raid seizes 15% Dirty Cash! Laundromat & Mansion cool Heat every day."),
		C2CColors::CleanGold);

	AddGuideCard(
		TEXT("5. CAMERA & KEYBOARD CONTROLS"),
		TEXT("- Hold Right-Click + move mouse: Look around the 3D diorama\n- WASD: Move forward/back/left/right   |   Q / E: Move down / up\n- R or Cam button: Snap back to the hero diorama view\n- F1 or H: Toggle this Help guide   |   F2 or DEV: Open Dev Panel\n- Esc: Close the open panel   |   FPS pill: Toggle live FPS / frame ms"),
		C2CColors::Sky);

	// Standalone Utility Controls (Save, Load, Reset, Quit)
	Box->AddSlot().AutoHeight().Padding(FMargin(0.f, 4.f, 0.f, 0.f))
	[
		SNew(SBorder).BorderImage(White).BorderBackgroundColor(C2CColors::CardBg).Padding(FMargin(10.f, 8.f))
		[
			SNew(SHorizontalBox)
			+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
			[
				MakeActionButton(TEXT("Save Now"), C2CColors::BtnGreen, [this]() {
					if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->SaveNow(true);
				})
			]
			+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
			[
				MakeActionButton(TEXT("Load Save"), C2CColors::BtnSky, [this]() {
					if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->LoadFromDisk(true);
				})
			]
			+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
			[
				bConfirmNewGame
					? MakeActionButton(TEXT("Confirm Reset (Day 1)"), C2CColors::BtnRed, [this]() {
						bConfirmNewGame = false;
						if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->StartNewGame();
					})
					: MakeActionButton(TEXT("New Game"), C2CColors::BtnAmber, [this]() {
						bConfirmNewGame = true;
						RebuildDrawerContent();
					})
			]
			+ SHorizontalBox::Slot().FillWidth(1.f)[ SNew(SSpacer) ]
			+ SHorizontalBox::Slot().AutoWidth()
			[
				MakeActionButton(TEXT("Quit Game"), C2CColors::BtnRed, [this]() {
					if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->QuitStandaloneGame();
				})
			]
		]
	];

	return Box;
}

TSharedRef<SWidget> SC2CHudWidget::BuildDevPanel(UC2CGameSubsystem* Sub)
{
	TSharedRef<SVerticalBox> Box = SNew(SVerticalBox);
	const FSlateBrush* White = FCoreStyle::Get().GetBrush("WhiteBrush");

	Box->AddSlot().AutoHeight()
	[
		MakeSectionHeader(
			TEXT("Developer & Testing Controls (F2)"),
			TEXT("Use these buttons to test all 5 hubs, laundering, raids, saves, and prop visibility without grinding."))
	];

	// Cash / Stash / Rep Row
	Box->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
	[
		SNew(SBorder).BorderImage(White).BorderBackgroundColor(C2CColors::CardBg).Padding(FMargin(10.f, 8.f))
		[
			SNew(SVerticalBox)
			+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 5.f))
			[
				SNew(STextBlock).Text(FText::FromString(TEXT("ECONOMY & PROGRESSION")))
				.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10)).ColorAndOpacity(FSlateColor(C2CColors::CleanGold))
			]
			+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
			[
				SNew(SHorizontalBox)
				+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
				[ MakeActionButton(TEXT("+$10k Dirty"), C2CColors::BtnGreen, [this]() { if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->DevAddCash(10000, 0); }) ]
				+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
				[ MakeActionButton(TEXT("+$10k Clean"), C2CColors::BtnAmber, [this]() { if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->DevAddCash(0, 10000); }) ]
				+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
				[ MakeActionButton(TEXT("+50 Stash / +20 Rep"), C2CColors::BtnSky, [this]() { if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->DevAddStashAndRep(50, 20); }) ]
			]
			+ SVerticalBox::Slot().AutoHeight()
			[
				SNew(SHorizontalBox)
				+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
				[ MakeActionButton(TEXT("Heat -> 0%"), C2CColors::BtnGreen, [this]() { if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->DevSetHeat(0.0); }) ]
				+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
				[ MakeActionButton(TEXT("Heat -> 85% (Raid Test)"), C2CColors::BtnRed, [this]() { if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->DevSetHeat(85.0); }) ]
				+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
				[ MakeActionButton(TEXT("Unlock Boat & Plane"), C2CColors::BtnSky, [this]() { if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->DevUnlockVehicles(); }) ]
				+ SHorizontalBox::Slot().AutoWidth()
				[ MakeActionButton(TEXT("Unlock T1-T5"), C2CColors::BtnAmber, [this]() { if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->DevUnlockAllHubs(); }) ]
			]
		]
	];

	// Save File & Prop Diagnostics
	Box->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
	[
		SNew(SBorder).BorderImage(White).BorderBackgroundColor(C2CColors::CardBg).Padding(FMargin(10.f, 8.f))
		[
			SNew(SVerticalBox)
			+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 4.f))
			[
				SNew(STextBlock).Text(FText::FromString(TEXT("SAVE FILE & WORLD PROP DIAGNOSTICS")))
				.Font(FCoreStyle::GetDefaultFontStyle("Bold", 10)).ColorAndOpacity(FSlateColor(C2CColors::Sky))
			]
			+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 4.f))
			[
				SNew(STextBlock).AutoWrapText(true)
				.Text(FText::FromString(FString::Printf(TEXT("Save Path:\n%s"), *Sub->GetSaveFilePathPublic())))
				.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9)).ColorAndOpacity(FSlateColor(C2CColors::TextPrimary))
			]
			+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
			[
				SNew(STextBlock).AutoWrapText(true)
				.Text(FText::FromString(FString::Printf(TEXT("Active Props:\n%s"), *Sub->GetWorldPropDebugSummary())))
				.Font(FCoreStyle::GetDefaultFontStyle("Regular", 9)).ColorAndOpacity(FSlateColor(C2CColors::TextMuted))
			]
			+ SVerticalBox::Slot().AutoHeight()
			[
				SNew(SHorizontalBox)
				+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
				[ MakeActionButton(TEXT("Save Now"), C2CColors::BtnGreen, [this]() { if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->SaveNow(true); }) ]
				+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
				[ MakeActionButton(TEXT("Load Save"), C2CColors::BtnSky, [this]() { if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->LoadFromDisk(true); }) ]
				+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
				[ MakeActionButton(TEXT("Refresh Props"), C2CColors::BtnSlate, [this]() { if (UC2CGameSubsystem* S = SubsystemPtr.Get()) { S->ApplySlotVisibilityInWorld(); S->OnStateChanged.Broadcast(); } }) ]
				+ SHorizontalBox::Slot().AutoWidth()
				[
					bConfirmNewGame
						? MakeActionButton(TEXT("Confirm Reset"), C2CColors::BtnRed, [this]() {
							bConfirmNewGame = false;
							if (UC2CGameSubsystem* S = SubsystemPtr.Get()) S->StartNewGame();
						})
						: MakeActionButton(TEXT("Reset Day 1"), C2CColors::BtnAmber, [this]() {
							bConfirmNewGame = true;
							RebuildDrawerContent();
						})
				]
			]
		]
	];

	return Box;
}
