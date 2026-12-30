#include "SCartelHudWidget.h"
#include "CartelCharacter.h"
#include "CartelEntities.h"
#include "CartelGameSubsystem.h"

#include "Engine/GameInstance.h"
#include "Engine/World.h"
#include "GenericPlatform/GenericPlatformMisc.h"
#include "Kismet/GameplayStatics.h"
#include "Styling/CoreStyle.h"
#include "Widgets/Input/SButton.h"
#include "Widgets/Layout/SBorder.h"
#include "Widgets/Layout/SBox.h"
#include "Widgets/Layout/SScrollBox.h"
#include "Widgets/Notifications/SProgressBar.h"
#include "Widgets/SBoxPanel.h"
#include "Widgets/SOverlay.h"
#include "Widgets/Text/STextBlock.h"

void SCartelHudWidget::Construct(const FArguments& InArgs)
{
	Sub = InArgs._Subsystem;

	const FSlateFontInfo FontTitle = FCoreStyle::GetDefaultFontStyle("Bold", 15);
	const FSlateFontInfo FontBold = FCoreStyle::GetDefaultFontStyle("Bold", 11);
	const FSlateFontInfo FontSmall = FCoreStyle::GetDefaultFontStyle("Regular", 10);
	const FSlateFontInfo FontTiny = FCoreStyle::GetDefaultFontStyle("Regular", 9);

	auto MakeBtn = [&](const FString& Label, FOnClicked OnClick, const FLinearColor& Tint = FLinearColor(0.16f, 0.20f, 0.26f, 1.f)) {
		return SNew(SButton)
			.ButtonColorAndOpacity(Tint)
			.OnClicked(OnClick)
			.ContentPadding(FMargin(10.f, 5.f))
			[
				SNew(STextBlock)
				.Text(FText::FromString(Label))
				.Font(FontTiny)
				.ColorAndOpacity(FLinearColor::White)
			];
	};

	ChildSlot
	[
		SNew(SOverlay)
		.Visibility(EVisibility::SelfHitTestInvisible)

		// Center crosshair dot
		+ SOverlay::Slot()
		.HAlign(HAlign_Center)
		.VAlign(VAlign_Center)
		[
			SNew(SBorder)
			.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
			.BorderBackgroundColor(FLinearColor(1.f, 1.f, 1.f, 0.72f))
			.Padding(FMargin(2.f))
			.Visibility(EVisibility::HitTestInvisible)
		]

		// Center [E] proximity prompt
		+ SOverlay::Slot()
		.HAlign(HAlign_Center)
		.VAlign(VAlign_Center)
		.Padding(FMargin(0.f, 76.f, 0.f, 0.f))
		[
			SNew(SBorder)
			.Visibility(this, &SCartelHudWidget::GetInteractPromptVisibility)
			.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
			.BorderBackgroundColor(FLinearColor(0.06f, 0.08f, 0.11f, 0.88f))
			.Padding(FMargin(14.f, 7.f))
			[
				SNew(STextBlock)
				.Text(this, &SCartelHudWidget::GetInteractPromptText)
				.Font(FontBold)
				.ColorAndOpacity(FLinearColor(0.98f, 0.82f, 0.28f, 1.f))
			]
		]

		// Top-left compact stats HUD
		+ SOverlay::Slot()
		.HAlign(HAlign_Left)
		.VAlign(VAlign_Top)
		.Padding(FMargin(16.f, 14.f))
		[
			SNew(SBorder)
			.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
			.BorderBackgroundColor(FLinearColor(0.05f, 0.07f, 0.10f, 0.82f))
			.Padding(FMargin(12.f, 8.f))
			.Visibility(EVisibility::SelfHitTestInvisible)
			[
				SNew(SVerticalBox)
				+ SVerticalBox::Slot().AutoHeight()
				[
					SNew(STextBlock)
					.Text(FText::FromString(TEXT("CARTEL LIFE 3D")))
					.Font(FontBold)
					.ColorAndOpacity(FLinearColor(0.96f, 0.72f, 0.18f, 1.f))
				]
				+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 2.f))
				[
					SNew(STextBlock)
					.Text(this, &SCartelHudWidget::GetTopStatsText)
					.Font(FontSmall)
					.ColorAndOpacity(FLinearColor(0.92f, 0.94f, 0.97f, 1.f))
				]
				+ SVerticalBox::Slot().AutoHeight()
				[
					SNew(STextBlock)
					.Text(this, &SCartelHudWidget::GetClockAndCurfewText)
					.Font(FontTiny)
					.ColorAndOpacity(FLinearColor(0.76f, 0.84f, 0.94f, 1.f))
				]
				+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 4.f, 0.f, 0.f))
				[
					SNew(SBox)
					.Visibility(this, &SCartelHudWidget::GetSuspicionVisibility)
					.HeightOverride(10.f)
					.WidthOverride(280.f)
					[
						SNew(SProgressBar)
						.Percent(this, &SCartelHudWidget::GetSuspicionFraction)
						.FillColorAndOpacity(this, &SCartelHudWidget::GetSuspicionBarColor)
					]
				]
			]
		]

		// Top-center compact Objective distance tracker
		+ SOverlay::Slot()
		.HAlign(HAlign_Center)
		.VAlign(VAlign_Top)
		.Padding(FMargin(0.f, 14.f, 0.f, 0.f))
		[
			SNew(SBorder)
			.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
			.BorderBackgroundColor(FLinearColor(0.05f, 0.08f, 0.12f, 0.84f))
			.Padding(FMargin(14.f, 6.f))
			.Visibility(EVisibility::HitTestInvisible)
			[
				SNew(STextBlock)
				.Text(this, &SCartelHudWidget::GetObjectiveText)
				.Font(FontBold)
				.ColorAndOpacity(FLinearColor(0.42f, 0.94f, 0.66f, 1.f))
			]
		]

		// Top-right FPS pill + compact drawer buttons
		+ SOverlay::Slot()
		.HAlign(HAlign_Right)
		.VAlign(VAlign_Top)
		.Padding(FMargin(16.f, 14.f))
		[
			SNew(SHorizontalBox)
			+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 8.f, 0.f))
			[
				SNew(SBorder)
				.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
				.BorderBackgroundColor(FLinearColor(0.05f, 0.07f, 0.10f, 0.82f))
				.Padding(FMargin(10.f, 6.f))
				[
					SNew(STextBlock)
					.Text(this, &SCartelHudWidget::GetFpsText)
					.Font(FontTiny)
					.ColorAndOpacity(FLinearColor(0.35f, 0.92f, 0.56f, 1.f))
				]
			]
			+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 5.f, 0.f))
			[
				MakeBtn(TEXT("Settings [O]"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleSettings(); return FReply::Handled(); }), FLinearColor(0.28f, 0.28f, 0.34f, 1.f))
			]
			+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 5.f, 0.f))
			[
				MakeBtn(TEXT("Phone [Tab]"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->TogglePhone(); return FReply::Handled(); }), FLinearColor(0.14f, 0.42f, 0.28f, 1.f))
			]
			+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 5.f, 0.f))
			[
				MakeBtn(TEXT("? Help [F1]"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleHelp(); return FReply::Handled(); }), FLinearColor(0.18f, 0.34f, 0.58f, 1.f))
			]
			+ SHorizontalBox::Slot().AutoWidth()
			[
				MakeBtn(TEXT("DEV [F2]"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleDevPanel(); return FReply::Handled(); }), FLinearColor(0.55f, 0.30f, 0.12f, 1.f))
			]
		]

		// Toast Alert banner (top-center)
		+ SOverlay::Slot()
		.HAlign(HAlign_Center)
		.VAlign(VAlign_Top)
		.Padding(FMargin(0.f, 76.f, 0.f, 0.f))
		[
			SNew(SBorder)
			.Visibility(this, &SCartelHudWidget::GetToastVisibility)
			.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
			.BorderBackgroundColor(this, &SCartelHudWidget::GetToastBorderColor)
			.Padding(FMargin(2.f))
			[
				SNew(SBorder)
				.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
				.BorderBackgroundColor(FLinearColor(0.06f, 0.08f, 0.12f, 0.94f))
				.Padding(FMargin(16.f, 8.f))
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(STextBlock)
						.Text(this, &SCartelHudWidget::GetToastTitleText)
						.Font(FontBold)
						.ColorAndOpacity(FLinearColor::White)
					]
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(STextBlock)
						.Text(this, &SCartelHudWidget::GetToastBodyText)
						.Font(FontTiny)
						.ColorAndOpacity(FLinearColor(0.84f, 0.88f, 0.94f, 1.f))
					]
				]
			]
		]

		// Bottom-left Next Step + controls strip
		+ SOverlay::Slot()
		.HAlign(HAlign_Left)
		.VAlign(VAlign_Bottom)
		.Padding(FMargin(16.f, 14.f))
		[
			SNew(SBorder)
			.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
			.BorderBackgroundColor(FLinearColor(0.05f, 0.07f, 0.10f, 0.78f))
			.Padding(FMargin(12.f, 7.f))
			.Visibility(EVisibility::SelfHitTestInvisible)
			[
				SNew(SVerticalBox)
				+ SVerticalBox::Slot().AutoHeight()
				[
					SNew(STextBlock)
					.Text(this, &SCartelHudWidget::GetNextStepText)
					.Font(FontTiny)
					.ColorAndOpacity(FLinearColor(0.98f, 0.82f, 0.30f, 1.f))
				]
				+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 2.f, 0.f, 0.f))
				[
					SNew(STextBlock)
					.Text(FText::FromString(TEXT("WASD Move  |  Shift Sprint  |  C Crouch  |  E Interact  |  F Car  |  V Cam  |  O Settings  |  F5 Save  |  F9 Load")))
					.Font(FontTiny)
					.ColorAndOpacity(FLinearColor(0.70f, 0.76f, 0.84f, 1.f))
				]
			]
		]

		// =====================================================================
		// Burner Phone Drawer [Tab]
		// =====================================================================
		+ SOverlay::Slot()
		.HAlign(HAlign_Center)
		.VAlign(VAlign_Center)
		[
			SNew(SBox)
			.WidthOverride(520.f)
			.Visibility(this, &SCartelHudWidget::GetPhoneVisibility)
			[
				SNew(SBorder)
				.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
				.BorderBackgroundColor(FLinearColor(0.05f, 0.08f, 0.11f, 0.96f))
				.Padding(FMargin(18.f))
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("BURNER PHONE  [Tab / Esc]")))
							.Font(FontTitle)
							.ColorAndOpacity(FLinearColor(0.28f, 0.92f, 0.56f, 1.f))
						]
						+ SHorizontalBox::Slot().AutoWidth()
						[
							MakeBtn(TEXT("Close"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->CloseAllDrawers(); return FReply::Handled(); }))
						]
					]
					// Tab bar
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 10.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[
							SNew(SButton)
							.ButtonColorAndOpacity(this, &SCartelHudWidget::GetPhoneTabTint, 0)
							.OnClicked(FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SetPhoneTab(0); return FReply::Handled(); }))
							.ContentPadding(FMargin(10.f, 6.f))
							[ SNew(STextBlock).Text(FText::FromString(TEXT("Supply & Orders"))).Font(FontBold).ColorAndOpacity(FLinearColor::White) ]
						]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[
							SNew(SButton)
							.ButtonColorAndOpacity(this, &SCartelHudWidget::GetPhoneTabTint, 1)
							.OnClicked(FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SetPhoneTab(1); return FReply::Handled(); }))
							.ContentPadding(FMargin(10.f, 6.f))
							[ SNew(STextBlock).Text(FText::FromString(TEXT("Crew"))).Font(FontBold).ColorAndOpacity(FLinearColor::White) ]
						]
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[
							SNew(SButton)
							.ButtonColorAndOpacity(this, &SCartelHudWidget::GetPhoneTabTint, 2)
							.OnClicked(FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SetPhoneTab(2); return FReply::Handled(); }))
							.ContentPadding(FMargin(10.f, 6.f))
							[ SNew(STextBlock).Text(FText::FromString(TEXT("Gear & Turf"))).Font(FontBold).ColorAndOpacity(FLinearColor::White) ]
						]
					]
					// Tab 0: Supply & Orders
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(SVerticalBox)
						.Visibility(this, &SCartelHudWidget::GetPhoneTab0Visibility)
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("Order Raw Supply to the Alley Dead Drop (paid with Clean Cash):")))
							.Font(FontSmall)
							.ColorAndOpacity(FLinearColor(0.84f, 0.88f, 0.92f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
						[
							SNew(STextBlock)
							.Text(this, &SCartelHudWidget::GetPhoneSupplyStatusText)
							.Font(FontTiny)
							.ColorAndOpacity(FLinearColor(0.84f, 0.72f, 0.98f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
						[
							SNew(SHorizontalBox)
							+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 8.f, 0.f))
							[
								MakeBtn(TEXT("Order +6 Raw ($300)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->OrderRawToDeadDrop(6, 300); return FReply::Handled(); }), FLinearColor(0.14f, 0.45f, 0.28f, 1.f))
							]
							+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 8.f, 0.f))
							[
								MakeBtn(TEXT("Order +14 Raw ($650)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->OrderRawToDeadDrop(14, 650); return FReply::Handled(); }), FLinearColor(0.14f, 0.45f, 0.28f, 1.f))
							]
							+ SHorizontalBox::Slot().AutoWidth()
							[
								MakeBtn(TEXT("+4 Cut ($120)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->OrderCuttingAgent(4, 120); return FReply::Handled(); }), FLinearColor(0.42f, 0.22f, 0.56f, 1.f))
							]
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
						[
							SNew(SHorizontalBox)
							+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
							[ MakeBtn(TEXT("Standard (0 Cut)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SetBatchStrain(ECartelStrain::Standard); return FReply::Handled(); }), FLinearColor(0.20f, 0.24f, 0.28f, 1.f)) ]
							+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
							[ MakeBtn(TEXT("Silver Haze (1 Cut)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SetBatchStrain(ECartelStrain::SilverHaze); return FReply::Handled(); }), FLinearColor(0.20f, 0.42f, 0.48f, 1.f)) ]
							+ SHorizontalBox::Slot().FillWidth(1.f)
							[ MakeBtn(TEXT("Midnight Gold (2)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SetBatchStrain(ECartelStrain::MidnightGold); return FReply::Handled(); }), FLinearColor(0.56f, 0.40f, 0.12f, 1.f)) ]
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("TODAY'S STREET BUYERS")))
							.Font(FontBold)
							.ColorAndOpacity(FLinearColor(0.96f, 0.78f, 0.24f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 10.f))
						[
							SNew(STextBlock)
							.Text(this, &SCartelHudWidget::GetOrdersSummaryText)
							.Font(FontSmall)
							.AutoWrapText(true)
							.ColorAndOpacity(FLinearColor(0.90f, 0.92f, 0.95f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 4.f))
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("RECENT ACTIVITY")))
							.Font(FontBold)
							.ColorAndOpacity(FLinearColor(0.70f, 0.80f, 0.94f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight()
						[
							SNew(SBox).MaxDesiredHeight(130.f)
							[
								SNew(SScrollBox)
								+ SScrollBox::Slot()
								[
									SNew(STextBlock)
									.Text(this, &SCartelHudWidget::GetActivityLogText)
									.Font(FontTiny)
									.AutoWrapText(true)
									.ColorAndOpacity(FLinearColor(0.78f, 0.84f, 0.90f, 1.f))
								]
							]
						]
					]
					// Tab 1: Crew Delegation
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(SVerticalBox)
						.Visibility(this, &SCartelHudWidget::GetPhoneTab1Visibility)
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("Hire loyal crew with Clean Cash to automate packing, selling, and street watch.")))
							.Font(FontSmall)
							.AutoWrapText(true)
							.ColorAndOpacity(FLinearColor(0.84f, 0.88f, 0.92f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 10.f))
						[
							SNew(STextBlock)
							.Text(this, &SCartelHudWidget::GetCrewSummaryText)
							.Font(FontSmall)
							.AutoWrapText(true)
							.ColorAndOpacity(FLinearColor(0.92f, 0.95f, 0.98f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
						[
							MakeBtn(TEXT("Hire Kieran — Lookout ($1,500 Clean)  [-28% Suspicion Rate]"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->HireCrewMember(TEXT("Lookout")); return FReply::Handled(); }), FLinearColor(0.16f, 0.38f, 0.54f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
						[
							MakeBtn(TEXT("Hire Dante — Packer ($2,500 Clean)  [Auto-packs 4 Raw/night]"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->HireCrewMember(TEXT("Packer")); return FReply::Handled(); }), FLinearColor(0.16f, 0.44f, 0.28f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight()
						[
							MakeBtn(TEXT("Hire Sasha — Runner ($4,000 Clean)  [Auto-sells 3 Bags/night]"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->HireCrewMember(TEXT("Runner")); return FReply::Handled(); }), FLinearColor(0.46f, 0.28f, 0.14f, 1.f))
						]
					]
					// Tab 2: Black Market Gear & Rival Turf
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(SVerticalBox)
						.Visibility(this, &SCartelHudWidget::GetPhoneTab2Visibility)
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
						[
							SNew(STextBlock)
							.Text(this, &SCartelHudWidget::GetGearTurfSummaryText)
							.Font(FontSmall)
							.AutoWrapText(true)
							.ColorAndOpacity(FLinearColor(0.92f, 0.94f, 0.97f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 4.f))
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("BLACK MARKET UPGRADES (Clean Cash)")))
							.Font(FontBold)
							.ColorAndOpacity(FLinearColor(0.45f, 0.85f, 1.0f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
						[
							SNew(SHorizontalBox)
							+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
							[ MakeBtn(TEXT("Backpack (Cap)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BuyUpgrade(TEXT("Backpack")); return FReply::Handled(); }), FLinearColor(0.18f, 0.34f, 0.56f, 1.f)) ]
							+ SHorizontalBox::Slot().FillWidth(1.f)
							[ MakeBtn(TEXT("Shoes (Sprint)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BuyUpgrade(TEXT("Shoes")); return FReply::Handled(); }), FLinearColor(0.18f, 0.34f, 0.56f, 1.f)) ]
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 10.f))
						[
							SNew(SHorizontalBox)
							+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
							[ MakeBtn(TEXT("Scrambler (-Heat)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BuyUpgrade(TEXT("Scrambler")); return FReply::Handled(); }), FLinearColor(0.36f, 0.22f, 0.52f, 1.f)) ]
							+ SHorizontalBox::Slot().FillWidth(1.f)
							[ MakeBtn(TEXT("Security (Turf)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BuyUpgrade(TEXT("Security")); return FReply::Handled(); }), FLinearColor(0.52f, 0.24f, 0.16f, 1.f)) ]
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 4.f))
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("RIVAL TURF CONTROL (+$350 Dirty/day each)")))
							.Font(FontBold)
							.ColorAndOpacity(FLinearColor(0.96f, 0.42f, 0.34f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
						[
							SNew(SHorizontalBox)
							+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
							[ MakeBtn(TEXT("Bribe Alley ($2k Dirty)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ClaimTurf(TEXT("Alley"), true); return FReply::Handled(); }), FLinearColor(0.16f, 0.44f, 0.28f, 1.f)) ]
							+ SHorizontalBox::Slot().FillWidth(1.f)
							[ MakeBtn(TEXT("War Alley (Redline)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ClaimTurf(TEXT("Alley"), false); return FReply::Handled(); }), FLinearColor(0.58f, 0.16f, 0.18f, 1.f)) ]
						]
						+ SVerticalBox::Slot().AutoHeight()
						[
							SNew(SHorizontalBox)
							+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
							[ MakeBtn(TEXT("Bribe North ($3.5k Dirty)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ClaimTurf(TEXT("North"), true); return FReply::Handled(); }), FLinearColor(0.16f, 0.44f, 0.28f, 1.f)) ]
							+ SHorizontalBox::Slot().FillWidth(1.f)
							[ MakeBtn(TEXT("War North (Jackals)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ClaimTurf(TEXT("North"), false); return FReply::Handled(); }), FLinearColor(0.58f, 0.16f, 0.18f, 1.f)) ]
						]
					]
				]
			]
		]

		// =====================================================================
		// ? Help Drawer [F1]
		// =====================================================================
		+ SOverlay::Slot()
		.HAlign(HAlign_Center)
		.VAlign(VAlign_Center)
		[
			SNew(SBox)
			.WidthOverride(520.f)
			.Visibility(this, &SCartelHudWidget::GetHelpVisibility)
			[
				SNew(SBorder)
				.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
				.BorderBackgroundColor(FLinearColor(0.05f, 0.08f, 0.12f, 0.97f))
				.Padding(FMargin(18.f))
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("HOW TO PLAY — CARTEL LIFE 3D")))
							.Font(FontTitle)
							.ColorAndOpacity(FLinearColor(0.45f, 0.78f, 1.0f, 1.f))
						]
						+ SHorizontalBox::Slot().AutoWidth()
						[
							MakeBtn(TEXT("Close"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->CloseAllDrawers(); return FReply::Handled(); }))
						]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 10.f))
					[
						SNew(STextBlock)
						.AutoWrapText(true)
						.Font(FontSmall)
						.ColorAndOpacity(FLinearColor(0.90f, 0.93f, 0.97f, 1.f))
						.Text(FText::FromString(TEXT(
							"1. START FROM NOTHING: Rob roaming pedestrians [E] for $20-$165 Clean cash, then buy 2 Raw from Trey (Dealer) [E] for $60!\n"
							"2. PACK & SELL: Pack Raw at your Safehouse table [E]. Sell bags to roaming pedestrians [E] or daily buyers (Marco, Nadia, Trev)!\n"
							"3. WASH & EXPAND: Wash dirty cash at Street Exchange [E], then buy Laundromat ($5k) -> Grow House ($12k) -> Warehouse ($28k) -> Mansion ($65k).\n"
							"4. STEALTH & COP: One patrol officer (Officer Bell) sweeps the district. Use Dumpsters [E] or safe hubs to lose sight & cool Suspicion.\n"
							"5. SETTINGS & FPS: Press [O] or click Settings [O] anytime to lower Quality, Resolution, or Resolution Scale for smoother FPS.\n\n"
							"Controls: WASD Move/Drive | Mouse Look | Shift Sprint | C Crouch | E Interact | F Car | V 1st/3rd | O Settings | Tab Phone | F1 Help | F2 Dev | F5 Save | F9 Load")))
					]
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 8.f, 0.f))
						[
							MakeBtn(TEXT("Resume Game"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->CloseAllDrawers(); return FReply::Handled(); }), FLinearColor(0.16f, 0.45f, 0.30f, 1.f))
						]
						+ SHorizontalBox::Slot().AutoWidth()
						[
							MakeBtn(TEXT("Quit to Desktop"), FOnClicked::CreateSP(this, &SCartelHudWidget::OnQuitClicked), FLinearColor(0.55f, 0.16f, 0.16f, 1.f))
						]
					]
				]
			]
		]

		// =====================================================================
		// DEV Panel [F2]
		// =====================================================================
		+ SOverlay::Slot()
		.HAlign(HAlign_Center)
		.VAlign(VAlign_Center)
		[
			SNew(SBox)
			.WidthOverride(620.f)
			.Visibility(this, &SCartelHudWidget::GetDevVisibility)
			[
				SNew(SBorder)
				.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
				.BorderBackgroundColor(FLinearColor(0.08f, 0.06f, 0.05f, 0.97f))
				.Padding(FMargin(18.f))
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("DEV TEST PANEL  [F2]")))
							.Font(FontTitle)
							.ColorAndOpacity(FLinearColor(0.98f, 0.62f, 0.24f, 1.f))
						]
						+ SHorizontalBox::Slot().AutoWidth()
						[
							MakeBtn(TEXT("Close"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->CloseAllDrawers(); return FReply::Handled(); }))
						]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
					[
						SNew(STextBlock)
						.Text(this, &SCartelHudWidget::GetDebugSummaryText)
						.Font(FontTiny)
						.ColorAndOpacity(FLinearColor(0.92f, 0.85f, 0.72f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("+$5k Dirty"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevAddDirtyCash(5000); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("+$5k Clean"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevAddCleanCash(5000); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("+10 Raw / Bags"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevAddRawAndBags(10, 10); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Toggle Laundro"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevToggleLaundromat(); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().AutoWidth()
						[ MakeBtn(TEXT("Toggle GrowHouse"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevToggleGrowHouse(); return FReply::Handled(); }), FLinearColor(0.18f, 0.44f, 0.24f, 1.f)) ]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("+4 Hours"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevAdvanceTimeHours(4.0); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Clear Heat"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevClearHeat(); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Test Police Chase"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevTriggerPoliceChase(); return FReply::Handled(); }), FLinearColor(0.62f, 0.16f, 0.18f, 1.f)) ]
						+ SHorizontalBox::Slot().AutoWidth()
						[ MakeBtn(TEXT("Refresh Orders"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevSpawnFreshOrders(); return FReply::Handled(); })) ]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("TP Apartment"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevTeleportToZone(TEXT("Apartment")); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("TP Alley Drop"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevTeleportToZone(TEXT("Alley")); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("TP Exchange"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevTeleportToZone(TEXT("Exchange")); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("TP Laundromat"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevTeleportToZone(TEXT("Laundromat")); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().AutoWidth()
						[ MakeBtn(TEXT("TP Grow House"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevTeleportToZone(TEXT("GrowHouse")); return FReply::Handled(); }), FLinearColor(0.18f, 0.44f, 0.24f, 1.f)) ]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 10.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Toggle WH"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevToggleWarehouse(); return FReply::Handled(); }), FLinearColor(0.46f, 0.34f, 0.14f, 1.f)) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Toggle Mansion"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevToggleMansion(); return FReply::Handled(); }), FLinearColor(0.56f, 0.42f, 0.12f, 1.f)) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Claim Turf"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevClaimAllTurf(); return FReply::Handled(); }), FLinearColor(0.52f, 0.18f, 0.20f, 1.f)) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("TP Warehouse"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevTeleportToZone(TEXT("Warehouse")); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("TP Mansion"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->DevTeleportToZone(TEXT("Mansion")); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().AutoWidth()
						[ MakeBtn(TEXT("Victory Stats"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->OpenVictoryScreen(); return FReply::Handled(); }), FLinearColor(0.62f, 0.46f, 0.14f, 1.f)) ]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
					[
						SNew(STextBlock)
						.Text(FText::FromString(TEXT("SAVE / LOAD SLOTS")))
						.Font(FontBold)
						.ColorAndOpacity(FLinearColor(0.45f, 0.85f, 1.0f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Save 1"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SaveSlot(1); return FReply::Handled(); }), FLinearColor(0.14f, 0.42f, 0.28f, 1.f)) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Load 1"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->LoadSlot(1); return FReply::Handled(); }), FLinearColor(0.18f, 0.34f, 0.56f, 1.f)) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Save 2"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SaveSlot(2); return FReply::Handled(); }), FLinearColor(0.14f, 0.42f, 0.28f, 1.f)) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Load 2"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->LoadSlot(2); return FReply::Handled(); }), FLinearColor(0.18f, 0.34f, 0.56f, 1.f)) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Save 3"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SaveSlot(3); return FReply::Handled(); }), FLinearColor(0.14f, 0.42f, 0.28f, 1.f)) ]
						+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Load 3"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->LoadSlot(3); return FReply::Handled(); }), FLinearColor(0.18f, 0.34f, 0.56f, 1.f)) ]
						+ SHorizontalBox::Slot().AutoWidth()
						[ MakeBtn(TEXT("New Game"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ResetNewGame(); return FReply::Handled(); }), FLinearColor(0.50f, 0.18f, 0.18f, 1.f)) ]
					]
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(STextBlock)
						.Text(this, &SCartelHudWidget::GetSaveSummaryText)
						.Font(FontTiny)
						.AutoWrapText(true)
						.ColorAndOpacity(FLinearColor(0.75f, 0.80f, 0.86f, 1.f))
					]
				]
			]
		]

		// =====================================================================
		// Graphics & Display Settings Drawer [O]
		// =====================================================================
		+ SOverlay::Slot()
		.HAlign(HAlign_Center)
		.VAlign(VAlign_Center)
		[
			SNew(SBox)
			.WidthOverride(560.f)
			.Visibility(this, &SCartelHudWidget::GetSettingsVisibility)
			[
				SNew(SBorder)
				.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
				.BorderBackgroundColor(FLinearColor(0.05f, 0.07f, 0.11f, 0.97f))
				.Padding(FMargin(18.f))
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("GRAPHICS & DISPLAY SETTINGS  [O]")))
							.Font(FontTitle)
							.ColorAndOpacity(FLinearColor(0.42f, 0.88f, 1.0f, 1.f))
						]
						+ SHorizontalBox::Slot().AutoWidth()
						[
							MakeBtn(TEXT("Close"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->CloseAllDrawers(); return FReply::Handled(); }))
						]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 10.f))
					[
						SNew(STextBlock)
						.Text(this, &SCartelHudWidget::GetSettingsSummaryText)
						.Font(FontTiny)
						.AutoWrapText(true)
						.ColorAndOpacity(FLinearColor(0.84f, 0.92f, 0.98f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 4.f))
					[
						SNew(STextBlock).Text(FText::FromString(TEXT("OVERALL QUALITY PRESET"))).Font(FontBold).ColorAndOpacity(FLinearColor(0.98f, 0.82f, 0.28f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Low (Fastest)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyGraphicsQualityPreset(0); return FReply::Handled(); }), FLinearColor(0.16f, 0.44f, 0.28f, 1.f)) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Medium"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyGraphicsQualityPreset(1); return FReply::Handled(); }), FLinearColor(0.20f, 0.36f, 0.56f, 1.f)) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("High"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyGraphicsQualityPreset(2); return FReply::Handled(); }), FLinearColor(0.46f, 0.30f, 0.14f, 1.f)) ]
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[ MakeBtn(TEXT("Epic"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyGraphicsQualityPreset(3); return FReply::Handled(); }), FLinearColor(0.52f, 0.18f, 0.22f, 1.f)) ]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 4.f))
					[
						SNew(STextBlock).Text(FText::FromString(TEXT("SCREEN RESOLUTION"))).Font(FontBold).ColorAndOpacity(FLinearColor(0.98f, 0.82f, 0.28f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("1280x720"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyResolutionPreset(1280, 720); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("1600x900"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyResolutionPreset(1600, 900); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("1920x1080"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyResolutionPreset(1920, 1080); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[ MakeBtn(TEXT("2560x1440"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyResolutionPreset(2560, 1440); return FReply::Handled(); })) ]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 4.f))
					[
						SNew(STextBlock).Text(FText::FromString(TEXT("WINDOW MODE & RESOLUTION SCALE"))).Font(FontBold).ColorAndOpacity(FLinearColor(0.98f, 0.82f, 0.28f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Fullscreen"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyWindowModePreset(0); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Borderless"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyWindowModePreset(1); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[ MakeBtn(TEXT("Windowed"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyWindowModePreset(2); return FReply::Handled(); })) ]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Scale 50%"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyResolutionScalePreset(50.f); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Scale 75%"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyResolutionScalePreset(75.f); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Scale 85%"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyResolutionScalePreset(85.f); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[ MakeBtn(TEXT("Scale 100%"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyResolutionScalePreset(100.f); return FReply::Handled(); })) ]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 4.f))
					[
						SNew(STextBlock).Text(FText::FromString(TEXT("VSYNC & FPS CAP"))).Font(FontBold).ColorAndOpacity(FLinearColor(0.98f, 0.82f, 0.28f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Toggle VSync"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleVSyncSetting(); return FReply::Handled(); }), FLinearColor(0.24f, 0.34f, 0.50f, 1.f)) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Cap 30"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyFpsCapPreset(30.f); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Cap 60"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyFpsCapPreset(60.f); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Cap 120"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyFpsCapPreset(120.f); return FReply::Handled(); })) ]
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[ MakeBtn(TEXT("Unlimited"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ApplyFpsCapPreset(0.f); return FReply::Handled(); })) ]
					]
				]
			]
		]

		// =====================================================================
		// Street Deal Negotiation Drawer
		// =====================================================================
		+ SOverlay::Slot()
		.HAlign(HAlign_Center)
		.VAlign(VAlign_Center)
		[
			SNew(SBox)
			.WidthOverride(460.f)
			.Visibility(this, &SCartelHudWidget::GetDealVisibility)
			[
				SNew(SBorder)
				.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
				.BorderBackgroundColor(FLinearColor(0.06f, 0.09f, 0.13f, 0.97f))
				.Padding(FMargin(18.f))
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
					[
						SNew(STextBlock)
						.Text(FText::FromString(TEXT("STREET DEAL NEGOTIATION")))
						.Font(FontTitle)
						.ColorAndOpacity(FLinearColor(0.98f, 0.80f, 0.24f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 12.f))
					[
						SNew(STextBlock)
						.Text(this, &SCartelHudWidget::GetPendingDealText)
						.Font(FontSmall)
						.AutoWrapText(true)
						.ColorAndOpacity(FLinearColor(0.92f, 0.95f, 0.98f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Fair Offer (100%)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ResolveDealOffer(0); return FReply::Handled(); }), FLinearColor(0.16f, 0.48f, 0.30f, 1.f)) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakeBtn(TEXT("Push +15%"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ResolveDealOffer(1); return FReply::Handled(); }), FLinearColor(0.62f, 0.42f, 0.12f, 1.f)) ]
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[ MakeBtn(TEXT("Hardball +30%"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ResolveDealOffer(2); return FReply::Handled(); }), FLinearColor(0.62f, 0.18f, 0.18f, 1.f)) ]
					]
					+ SVerticalBox::Slot().AutoHeight()
					[
						MakeBtn(TEXT("Walk Away"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->CloseAllDrawers(); return FReply::Handled(); }))
					]
				]
			]
		]

		// =====================================================================
		// Victory / Endgame Stats Screen
		// =====================================================================
		+ SOverlay::Slot()
		.HAlign(HAlign_Center)
		.VAlign(VAlign_Center)
		[
			SNew(SBox)
			.WidthOverride(480.f)
			.Visibility(this, &SCartelHudWidget::GetVictoryVisibility)
			[
				SNew(SBorder)
				.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
				.BorderBackgroundColor(FLinearColor(0.08f, 0.07f, 0.04f, 0.98f))
				.Padding(FMargin(22.f))
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
					[
						SNew(STextBlock)
						.Text(FText::FromString(TEXT("EMPIRE SUMMARY — CARTEL LIFE 3D")))
						.Font(FontTitle)
						.ColorAndOpacity(FLinearColor(1.0f, 0.84f, 0.24f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 14.f))
					[
						SNew(STextBlock)
						.Text(this, &SCartelHudWidget::GetVictoryStatsText)
						.Font(FontSmall)
						.AutoWrapText(true)
						.ColorAndOpacity(FLinearColor(0.95f, 0.94f, 0.90f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 8.f, 0.f))
						[ MakeBtn(TEXT("Continue Sandbox"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ContinueSandbox(); return FReply::Handled(); }), FLinearColor(0.16f, 0.48f, 0.30f, 1.f)) ]
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[ MakeBtn(TEXT("New Empire (Reset)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) { Sub->ResetNewGame(); Sub->CloseAllDrawers(); } return FReply::Handled(); }), FLinearColor(0.56f, 0.18f, 0.18f, 1.f)) ]
					]
				]
			]
		]

		// =====================================================================
		// Corner Minimap / Radar (bottom-right)
		// =====================================================================
		+ SOverlay::Slot()
		.HAlign(HAlign_Right)
		.VAlign(VAlign_Bottom)
		.Padding(FMargin(16.f, 14.f))
		[
			SNew(SBox)
			.WidthOverride(132.f)
			.HeightOverride(132.f)
			.Visibility(this, &SCartelHudWidget::GetMinimapVisibility)
			[
				SNew(SBorder)
				.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
				.BorderBackgroundColor(FLinearColor(0.04f, 0.06f, 0.09f, 0.84f))
				.Padding(FMargin(2.f))
				[
					SNew(SOverlay)
					// Wet vertical road strip down the middle
					+ SOverlay::Slot().HAlign(HAlign_Center).VAlign(VAlign_Fill)
					[
						SNew(SBox).WidthOverride(16.f)
						[
							SNew(SBorder)
							.BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
							.BorderBackgroundColor(FLinearColor(0.16f, 0.18f, 0.22f, 0.72f))
						]
					]
					// Hub dots (static references around center)
					+ SOverlay::Slot().HAlign(HAlign_Center).VAlign(VAlign_Center)
					[ SAssignNew(MapCarDot, SBorder).BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush")).BorderBackgroundColor(FLinearColor(0.26f, 0.88f, 1.0f, 1.f)).Padding(FMargin(3.f)) ]
					+ SOverlay::Slot().HAlign(HAlign_Center).VAlign(VAlign_Center)
					[ SAssignNew(MapCopDot0, SBorder).BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush")).BorderBackgroundColor(FLinearColor(0.98f, 0.22f, 0.22f, 1.f)).Padding(FMargin(3.f)) ]
					+ SOverlay::Slot().HAlign(HAlign_Center).VAlign(VAlign_Center)
					[ SAssignNew(MapCopDot1, SBorder).BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush")).BorderBackgroundColor(FLinearColor(0.98f, 0.22f, 0.22f, 1.f)).Padding(FMargin(3.f)) ]
					+ SOverlay::Slot().HAlign(HAlign_Center).VAlign(VAlign_Center)
					[ SAssignNew(MapPlayerDot, SBorder).BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush")).BorderBackgroundColor(FLinearColor(1.0f, 0.86f, 0.22f, 1.f)).Padding(FMargin(4.f)) ]
					+ SOverlay::Slot().HAlign(HAlign_Left).VAlign(VAlign_Top).Padding(FMargin(4.f, 2.f))
					[ SNew(STextBlock).Text(FText::FromString(TEXT("N"))).Font(FontTiny).ColorAndOpacity(FLinearColor(0.75f, 0.82f, 0.90f, 0.85f)) ]
				]
			]
		]
	];
}

void SCartelHudWidget::Tick(const FGeometry& AllottedGeometry, const double InCurrentTime, const float InDeltaTime)
{
	SCompoundWidget::Tick(AllottedGeometry, InCurrentTime, InDeltaTime);
	if (InDeltaTime > 0.0005f)
	{
		const double InstantFps = 1.0 / static_cast<double>(InDeltaTime);
		SmoothedFps = FMath::Lerp(SmoothedFps, InstantFps, 0.08);
		SmoothedMs = FMath::Lerp(SmoothedMs, static_cast<double>(InDeltaTime) * 1000.0, 0.08);
	}
	UpdateMinimapDots();
}

void SCartelHudWidget::UpdateMinimapDots()
{
	if (!Sub.IsValid() || !MapPlayerDot.IsValid()) return;
	UWorld* World = Sub->GetGameInstance() ? Sub->GetGameInstance()->GetWorld() : nullptr;
	if (!World) return;

	const FVector MinB = Sub->GetWorldMinBounds();
	const FVector MaxB = Sub->GetWorldMaxBounds();
	const float CenterX = (MinB.X + MaxB.X) * 0.5f;
	const float CenterY = (MinB.Y + MaxB.Y) * 0.5f;
	const float HalfX = FMath::Max((MaxB.X - MinB.X) * 0.5f, 500.f);
	const float HalfY = FMath::Max((MaxB.Y - MinB.Y) * 0.5f, 500.f);
	auto WorldToMap = [CenterX, CenterY, HalfX, HalfY](const FVector& Loc) -> FVector2D {
		const float NX = FMath::Clamp((Loc.X - CenterX) / HalfX, -0.92f, 0.92f);
		const float NY = FMath::Clamp(-(Loc.Y - CenterY) / HalfY, -0.92f, 0.92f);
		return FVector2D(NX * 56.f, NY * 56.f);
	};

	if (ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(World, 0)))
	{
		MapPlayerDot->SetRenderTransform(FSlateRenderTransform(WorldToMap(Player->GetActorLocation())));
	}

	if (MapCarDot.IsValid())
	{
		TArray<AActor*> Cars;
		UGameplayStatics::GetAllActorsOfClass(World, ACartelVehicle::StaticClass(), Cars);
		if (Cars.Num() > 0 && Cars[0])
		{
			MapCarDot->SetRenderTransform(FSlateRenderTransform(WorldToMap(Cars[0]->GetActorLocation())));
		}
	}

	TArray<AActor*> Npcs;
	UGameplayStatics::GetAllActorsOfClass(World, ACartelNPC::StaticClass(), Npcs);
	int32 CopIdx = 0;
	for (AActor* A : Npcs)
	{
		if (ACartelNPC* N = Cast<ACartelNPC>(A))
		{
			if (N->GetRole() == ECartelNpcRole::Police)
			{
				TSharedPtr<SBorder> Dot = (CopIdx == 0) ? MapCopDot0 : (CopIdx == 1 ? MapCopDot1 : nullptr);
				if (Dot.IsValid())
				{
					Dot->SetVisibility(EVisibility::HitTestInvisible);
					Dot->SetRenderTransform(FSlateRenderTransform(WorldToMap(N->GetActorLocation())));
				}
				++CopIdx;
			}
		}
	}
	if (CopIdx < 2 && MapCopDot1.IsValid())
	{
		MapCopDot1->SetVisibility(EVisibility::Collapsed);
	}
}

FText SCartelHudWidget::GetTopStatsText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const FCartelGameState& St = Sub->GetState();
	return FText::FromString(FString::Printf(
		TEXT("[%s]   Dirty: %s   |   Clean: %s   |   Pack: %d/%d   |   Raw: %d   |   Bags: %d   |   %s (%d%%)"),
		*Sub->GetRankTitle(),
		*UCartelGameSubsystem::FormatMoney(St.CashDirty),
		*UCartelGameSubsystem::FormatMoney(St.CashClean),
		Sub->GetCarriedCount(),
		Sub->GetCarryCapacity(),
		St.RawUnits,
		St.BaggedUnits,
		*UCartelGameSubsystem::GetStrainLabel(St.ActiveStrain),
		static_cast<int32>(FMath::RoundToInt(St.MixPurity))));
}

FText SCartelHudWidget::GetClockAndCurfewText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const FCartelGameState& St = Sub->GetState();
	const int32 HeatPct = static_cast<int32>(FMath::RoundToInt(St.Heat));
	const int32 SuspPct = static_cast<int32>(FMath::RoundToInt(St.Suspicion));
	return FText::FromString(FString::Printf(
		TEXT("Day %d  %s%s   |   Heat: %d%%   |   Susp: %d%%   |   L:%s  G:%s  WH:%s  M:%s"),
		St.Day,
		*Sub->FormatClock(),
		Sub->IsCurfewActive() ? TEXT(" [CURFEW]") : TEXT(""),
		HeatPct,
		SuspPct,
		St.bOwnsLaundromat ? TEXT("OK") : TEXT("$5k"),
		St.bOwnsGrowHouse ? TEXT("OK") : TEXT("$12k"),
		St.bOwnsWarehouse ? TEXT("OK") : TEXT("$28k"),
		St.bOwnsMansion ? TEXT("OK") : TEXT("$65k")));
}

FText SCartelHudWidget::GetObjectiveText() const
{
	return Sub.IsValid() ? FText::FromString(Sub->GetActiveObjectiveText()) : FText::GetEmpty();
}

EVisibility SCartelHudWidget::GetSuspicionVisibility() const
{
	if (!Sub.IsValid()) return EVisibility::Collapsed;
	return (Sub->GetState().Suspicion > 1.0) ? EVisibility::HitTestInvisible : EVisibility::Collapsed;
}

TOptional<float> SCartelHudWidget::GetSuspicionFraction() const
{
	if (!Sub.IsValid()) return 0.f;
	return static_cast<float>(FMath::Clamp(Sub->GetState().Suspicion / 100.0, 0.0, 1.0));
}

FSlateColor SCartelHudWidget::GetSuspicionBarColor() const
{
	if (!Sub.IsValid()) return FSlateColor(FLinearColor(0.95f, 0.72f, 0.16f));
	const double S = Sub->GetState().Suspicion;
	if (S >= 75.0) return FSlateColor(FLinearColor(0.96f, 0.18f, 0.18f));
	if (S >= 40.0) return FSlateColor(FLinearColor(0.98f, 0.56f, 0.12f));
	return FSlateColor(FLinearColor(0.98f, 0.84f, 0.22f));
}

FText SCartelHudWidget::GetPhoneSupplyStatusText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const FCartelGameState& St = Sub->GetState();
	return FText::FromString(FString::Printf(
		TEXT("Dead Drop Waiting: %d Raw   |   Cutting Agent: %d   |   Batch Purity: %d%%"),
		St.DeadDropReadyUnits,
		St.CuttingAgent,
		static_cast<int32>(FMath::RoundToInt(St.MixPurity))));
}

FText SCartelHudWidget::GetFpsText() const
{
	return FText::FromString(FString::Printf(TEXT("%.0f FPS  (%.1f ms)"), SmoothedFps, SmoothedMs));
}

FText SCartelHudWidget::GetNextStepText() const
{
	return Sub.IsValid() ? FText::FromString(Sub->GetNextStepHint()) : FText::GetEmpty();
}

FText SCartelHudWidget::GetInteractPromptText() const
{
	if (!Sub.IsValid() || Sub->IsAnyDrawerOpen()) return FText::GetEmpty();
	if (UWorld* World = Sub->GetGameInstance() ? Sub->GetGameInstance()->GetWorld() : nullptr)
	{
		if (ACartelCharacter* Player = Cast<ACartelCharacter>(UGameplayStatics::GetPlayerCharacter(World, 0)))
		{
			return FText::FromString(Player->GetCurrentInteractPrompt());
		}
	}
	return FText::GetEmpty();
}

EVisibility SCartelHudWidget::GetInteractPromptVisibility() const
{
	if (!Sub.IsValid() || Sub->IsAnyDrawerOpen()) return EVisibility::Collapsed;
	return GetInteractPromptText().IsEmpty() ? EVisibility::Collapsed : EVisibility::HitTestInvisible;
}

FText SCartelHudWidget::GetToastTitleText() const
{
	return Sub.IsValid() ? FText::FromString(Sub->GetToast().Title) : FText::GetEmpty();
}

FText SCartelHudWidget::GetToastBodyText() const
{
	return Sub.IsValid() ? FText::FromString(Sub->GetToast().Message) : FText::GetEmpty();
}

EVisibility SCartelHudWidget::GetToastVisibility() const
{
	return (Sub.IsValid() && Sub->GetToast().bVisible) ? EVisibility::HitTestInvisible : EVisibility::Collapsed;
}

FSlateColor SCartelHudWidget::GetToastBorderColor() const
{
	if (!Sub.IsValid()) return FSlateColor(FLinearColor(0.28f, 0.56f, 0.92f));
	switch (Sub->GetToast().Tone)
	{
	case ECartelToastTone::Success: return FSlateColor(FLinearColor(0.18f, 0.85f, 0.45f));
	case ECartelToastTone::Warning: return FSlateColor(FLinearColor(0.96f, 0.68f, 0.14f));
	case ECartelToastTone::Error: return FSlateColor(FLinearColor(0.94f, 0.24f, 0.24f));
	default: return FSlateColor(FLinearColor(0.32f, 0.64f, 0.98f));
	}
}

EVisibility SCartelHudWidget::GetPhoneVisibility() const
{
	return (Sub.IsValid() && Sub->IsPhoneOpen()) ? EVisibility::Visible : EVisibility::Collapsed;
}

EVisibility SCartelHudWidget::GetPhoneTab0Visibility() const
{
	return (Sub.IsValid() && Sub->GetPhoneTab() == 0) ? EVisibility::Visible : EVisibility::Collapsed;
}

EVisibility SCartelHudWidget::GetPhoneTab1Visibility() const
{
	return (Sub.IsValid() && Sub->GetPhoneTab() == 1) ? EVisibility::Visible : EVisibility::Collapsed;
}

EVisibility SCartelHudWidget::GetPhoneTab2Visibility() const
{
	return (Sub.IsValid() && Sub->GetPhoneTab() == 2) ? EVisibility::Visible : EVisibility::Collapsed;
}

FSlateColor SCartelHudWidget::GetPhoneTabTint(int32 TabIdx) const
{
	const bool bActive = Sub.IsValid() && Sub->GetPhoneTab() == TabIdx;
	return FSlateColor(bActive ? FLinearColor(0.18f, 0.50f, 0.34f, 1.f) : FLinearColor(0.14f, 0.18f, 0.24f, 1.f));
}

FText SCartelHudWidget::GetCrewSummaryText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const FCartelGameState& St = Sub->GetState();
	return FText::FromString(FString::Printf(
		TEXT("• Kieran (Lookout): %s\n• Dante (Packer): %s\n• Sasha (Runner): %s"),
		St.bCrewLookoutHired ? TEXT("HIRED (-28% Suspicion)") : TEXT("AVAILABLE ($1,500 Clean)"),
		St.bCrewPackerHired ? TEXT("HIRED (Auto-packs 4 Raw/night)") : TEXT("AVAILABLE ($2,500 Clean)"),
		St.bCrewRunnerHired ? TEXT("HIRED (Auto-sells 3 Bags/night)") : TEXT("AVAILABLE ($4,000 Clean)")));
}

FText SCartelHudWidget::GetGearTurfSummaryText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const FCartelGameState& St = Sub->GetState();
	const int32 Power = St.Reputation + St.SecurityLevel * 3 + (St.bCrewLookoutHired ? 2 : 0) + (St.bCrewRunnerHired ? 2 : 0);
	return FText::FromString(FString::Printf(
		TEXT("Backpack Lv%d (Cap %d)  |  Shoes Lv%d  |  Scrambler Lv%d (%d%% Heat)  |  Security Lv%d (War Power %d)\nTurf — Alley (Redline, need 8): %s  |  North (Jackals, need 13): %s"),
		St.BackpackLevel,
		Sub->GetCarryCapacity(),
		St.ShoeLevel,
		St.ScramblerLevel,
		static_cast<int32>(FMath::RoundToInt(Sub->GetHeatMultiplier() * 100.0)),
		St.SecurityLevel,
		Power,
		St.bTurfAlleyOwned ? TEXT("OWNED (+$350/d)") : TEXT("RIVAL"),
		St.bTurfNorthOwned ? TEXT("OWNED (+$350/d)") : TEXT("RIVAL")));
}

EVisibility SCartelHudWidget::GetHelpVisibility() const
{
	return (Sub.IsValid() && Sub->IsHelpOpen()) ? EVisibility::Visible : EVisibility::Collapsed;
}

EVisibility SCartelHudWidget::GetDevVisibility() const
{
	return (Sub.IsValid() && Sub->IsDevOpen()) ? EVisibility::Visible : EVisibility::Collapsed;
}

EVisibility SCartelHudWidget::GetSettingsVisibility() const
{
	return (Sub.IsValid() && Sub->IsSettingsOpen()) ? EVisibility::Visible : EVisibility::Collapsed;
}

FText SCartelHudWidget::GetSettingsSummaryText() const
{
	return Sub.IsValid() ? FText::FromString(Sub->GetSettingsSummaryText()) : FText::GetEmpty();
}

EVisibility SCartelHudWidget::GetDealVisibility() const
{
	return (Sub.IsValid() && Sub->IsDealOpen()) ? EVisibility::Visible : EVisibility::Collapsed;
}

EVisibility SCartelHudWidget::GetVictoryVisibility() const
{
	return (Sub.IsValid() && Sub->IsVictoryOpen()) ? EVisibility::Visible : EVisibility::Collapsed;
}

EVisibility SCartelHudWidget::GetMinimapVisibility() const
{
	return (Sub.IsValid() && !Sub->IsAnyDrawerOpen()) ? EVisibility::HitTestInvisible : EVisibility::Collapsed;
}

FText SCartelHudWidget::GetPendingDealText() const
{
	return Sub.IsValid() ? FText::FromString(Sub->GetPendingDealSummary()) : FText::GetEmpty();
}

FText SCartelHudWidget::GetVictoryStatsText() const
{
	return Sub.IsValid() ? FText::FromString(Sub->GetVictoryStatsText()) : FText::GetEmpty();
}

FText SCartelHudWidget::GetOrdersSummaryText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	FString Out;
	for (const FCartelBuyerOrder& O : Sub->GetState().Orders)
	{
		Out += FString::Printf(
			TEXT("• %s (Lv%d, %s): %d bag(s) -> %s  [Pref: %s]  [%s]\n"),
			*O.BuyerName,
			Sub->GetBuyerLoyalty(O.BuyerName),
			*O.SpotHint,
			O.BagsWanted,
			*UCartelGameSubsystem::FormatMoney(O.PayoutDirty),
			*UCartelGameSubsystem::GetStrainLabel(O.PreferredStrain),
			O.bCompleted ? TEXT("DONE") : TEXT("WAITING"));
	}
	return FText::FromString(Out.TrimEnd());
}

FText SCartelHudWidget::GetSaveSummaryText() const
{
	return Sub.IsValid() ? FText::FromString(Sub->GetActiveSaveSummary()) : FText::GetEmpty();
}

FText SCartelHudWidget::GetDebugSummaryText() const
{
	return Sub.IsValid() ? FText::FromString(Sub->GetDebugSummary()) : FText::GetEmpty();
}

FText SCartelHudWidget::GetActivityLogText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	FString Out;
	for (const FCartelActivityEntry& E : Sub->GetState().ActivityLog)
	{
		Out += FString::Printf(TEXT("[D%d %s] %s\n"), E.Day, *E.TimeLabel, *E.Message);
	}
	return FText::FromString(Out.TrimEnd());
}

FReply SCartelHudWidget::OnQuitClicked()
{
	FPlatformMisc::RequestExit(false);
	return FReply::Handled();
}
