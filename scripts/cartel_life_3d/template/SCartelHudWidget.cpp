#include "SCartelHudWidget.h"
#include "CartelCharacter.h"
#include "CartelEntities.h"
#include "CartelGameSubsystem.h"

#include "Brushes/SlateRoundedBoxBrush.h"
#include "Engine/GameInstance.h"
#include "Engine/World.h"
#include "Framework/Text/TextLayout.h"
#include "GenericPlatform/GenericPlatformMisc.h"
#include "Kismet/GameplayStatics.h"
#include "Styling/CoreStyle.h"
#include "Styling/SlateTypes.h"
#include "Widgets/Input/SButton.h"
#include "Widgets/Layout/SBorder.h"
#include "Widgets/Layout/SBox.h"
#include "Widgets/Layout/SScrollBox.h"
#include "Widgets/Notifications/SProgressBar.h"
#include "Widgets/SBoxPanel.h"
#include "Widgets/SOverlay.h"
#include "Widgets/Text/STextBlock.h"

SCartelHudWidget::~SCartelHudWidget() = default;

void SCartelHudWidget::Construct(const FArguments& InArgs)
{
	Sub = InArgs._Subsystem;

	const FSlateFontInfo FontPhoneClock = FCoreStyle::GetDefaultFontStyle("Bold", 30);
	const FSlateFontInfo FontPhoneIcon = FCoreStyle::GetDefaultFontStyle("Bold", 16);
	const FSlateFontInfo FontTitle = FCoreStyle::GetDefaultFontStyle("Bold", 15);
	const FSlateFontInfo FontBold = FCoreStyle::GetDefaultFontStyle("Bold", 11);
	const FSlateFontInfo FontSmall = FCoreStyle::GetDefaultFontStyle("Regular", 10);
	const FSlateFontInfo FontTiny = FCoreStyle::GetDefaultFontStyle("Regular", 9);
	const FSlateFontInfo FontMicro = FCoreStyle::GetDefaultFontStyle("Bold", 8);

	auto MakeRoundBrush = [&](const FLinearColor& Fill, float Radius, const FLinearColor& Outline = FLinearColor::Transparent, float OutlineWidth = 0.f) -> const FSlateBrush*
	{
		TSharedPtr<FSlateRoundedBoxBrush> Brush = (OutlineWidth > 0.f)
			? MakeShared<FSlateRoundedBoxBrush>(Fill, Radius, Outline, OutlineWidth)
			: MakeShared<FSlateRoundedBoxBrush>(Fill, Radius);
		PhoneBrushes.Add(Brush);
		return Brush.Get();
	};

	auto MakePhoneBtnStyle = [&](const FLinearColor& Fill, float Radius = 10.f, const FLinearColor& Outline = FLinearColor(1.f, 1.f, 1.f, 0.12f), float OutlineWidth = 1.f) -> const FButtonStyle*
	{
		const FLinearColor HoverFill(
			FMath::Min(Fill.R + 0.08f, 1.f),
			FMath::Min(Fill.G + 0.08f, 1.f),
			FMath::Min(Fill.B + 0.08f, 1.f),
			Fill.A);
		const FLinearColor PressFill(
			FMath::Max(Fill.R - 0.06f, 0.f),
			FMath::Max(Fill.G - 0.06f, 0.f),
			FMath::Max(Fill.B - 0.06f, 0.f),
			Fill.A);
		TSharedPtr<FButtonStyle> Style = MakeShared<FButtonStyle>();
		Style->SetNormal(*MakeRoundBrush(Fill, Radius, Outline, OutlineWidth));
		Style->SetHovered(*MakeRoundBrush(HoverFill, Radius, FLinearColor(1.f, 1.f, 1.f, 0.28f), OutlineWidth));
		Style->SetPressed(*MakeRoundBrush(PressFill, Radius, Outline, OutlineWidth));
		Style->SetNormalPadding(FMargin(8.f, 5.f));
		Style->SetPressedPadding(FMargin(8.f, 6.f, 8.f, 4.f));
		PhoneButtonStyles.Add(Style);
		return Style.Get();
	};

	auto MakePhoneBtn = [&](const FString& Label, FOnClicked OnClick, const FLinearColor& Tint = FLinearColor(0.14f, 0.19f, 0.27f, 1.f), float Radius = 10.f) {
		return SNew(SButton)
			.ButtonStyle(MakePhoneBtnStyle(Tint, Radius))
			.OnClicked(OnClick)
			.HAlign(HAlign_Center)
			.VAlign(VAlign_Center)
			[
				SNew(STextBlock)
				.Text(FText::FromString(Label))
				.Font(FontMicro)
				.ColorAndOpacity(FLinearColor::White)
				.Justification(ETextJustify::Center)
			];
	};

	auto MakeAppTile = [&](const FString& Glyph, const FString& AppName, const FLinearColor& TileColor, int32 TabIdx, TAttribute<FText> BadgeAttr) {
		return SNew(SVerticalBox)
			+ SVerticalBox::Slot().AutoHeight().HAlign(HAlign_Center)
			[
				SNew(SOverlay)
				+ SOverlay::Slot()
				[
					SNew(SBox).WidthOverride(64.f).HeightOverride(64.f)
					[
						SNew(SButton)
						.ButtonStyle(MakePhoneBtnStyle(TileColor, 16.f, FLinearColor(1.f, 1.f, 1.f, 0.22f), 1.2f))
						.OnClicked(FOnClicked::CreateLambda([this, TabIdx]() { if (Sub.IsValid()) Sub->SetPhoneTab(TabIdx); return FReply::Handled(); }))
						.HAlign(HAlign_Center)
						.VAlign(VAlign_Center)
						[
							SNew(STextBlock)
							.Text(FText::FromString(Glyph))
							.Font(FontPhoneIcon)
							.ColorAndOpacity(FLinearColor::White)
							.Justification(ETextJustify::Center)
						]
					]
				]
				+ SOverlay::Slot().HAlign(HAlign_Right).VAlign(VAlign_Top).Padding(FMargin(0.f, -3.f, -4.f, 0.f))
				[
					SNew(SBorder)
					.Visibility(BadgeAttr.IsBound() ? EVisibility::HitTestInvisible : EVisibility::Collapsed)
					.BorderImage(MakeRoundBrush(FLinearColor(0.92f, 0.18f, 0.20f, 1.f), 8.f, FLinearColor(0.03f, 0.04f, 0.06f, 1.f), 1.2f))
					.Padding(FMargin(5.f, 1.f))
					[
						SNew(STextBlock)
						.Text(BadgeAttr)
						.Font(FontMicro)
						.ColorAndOpacity(FLinearColor::White)
					]
				]
			]
			+ SVerticalBox::Slot().AutoHeight().HAlign(HAlign_Center).Padding(FMargin(0.f, 4.f, 0.f, 0.f))
			[
				SNew(STextBlock)
				.Text(FText::FromString(AppName))
				.Font(FontTiny)
				.ColorAndOpacity(FLinearColor(0.92f, 0.95f, 0.99f, 1.f))
			];
	};

	auto MakeDockIcon = [&](const FString& Label, int32 TabIdx, const FLinearColor& Bg) {
		return SNew(SBox).WidthOverride(44.f).HeightOverride(34.f)
			[
				SNew(SButton)
				.ButtonStyle(MakePhoneBtnStyle(Bg, 10.f, FLinearColor(1.f, 1.f, 1.f, 0.14f), 1.f))
				.OnClicked(FOnClicked::CreateLambda([this, TabIdx]() { if (Sub.IsValid()) Sub->SetPhoneTab(TabIdx); return FReply::Handled(); }))
				.HAlign(HAlign_Center)
				.VAlign(VAlign_Center)
				[
					SNew(STextBlock)
					.Text(FText::FromString(Label))
					.Font(FontMicro)
					.ColorAndOpacity(FLinearColor::White)
					.Justification(ETextJustify::Center)
				]
			];
	};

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
				+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 2.f, 0.f, 0.f))
				[
					SNew(STextBlock)
					.Text(this, &SCartelHudWidget::GetWantedStarsText)
					.Font(FontSmall)
					.ColorAndOpacity(this, &SCartelHudWidget::GetWantedStarsColor)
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
		// Handheld Mobile Smartphone [Tab / P]
		// =====================================================================
		+ SOverlay::Slot()
		.HAlign(HAlign_Right)
		.VAlign(VAlign_Bottom)
		.Padding(FMargin(0.f, 0.f, 24.f, 20.f))
		[
			SNew(SHorizontalBox)
			.Visibility(this, &SCartelHudWidget::GetPhoneVisibility)
			// Left hardware buttons (mute + volume up/down)
			+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Top).Padding(FMargin(0.f, 118.f, 0.f, 0.f))
			[
				SNew(SVerticalBox)
				+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 12.f))
				[
					SNew(SBox).WidthOverride(3.f).HeightOverride(20.f)
					[ SNew(SBorder).BorderImage(MakeRoundBrush(FLinearColor(0.32f, 0.35f, 0.40f, 1.f), 1.5f)) ]
				]
				+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
				[
					SNew(SBox).WidthOverride(3.f).HeightOverride(34.f)
					[ SNew(SBorder).BorderImage(MakeRoundBrush(FLinearColor(0.32f, 0.35f, 0.40f, 1.f), 1.5f)) ]
				]
				+ SVerticalBox::Slot().AutoHeight()
				[
					SNew(SBox).WidthOverride(3.f).HeightOverride(34.f)
					[ SNew(SBorder).BorderImage(MakeRoundBrush(FLinearColor(0.32f, 0.35f, 0.40f, 1.f), 1.5f)) ]
				]
			]
			// Titanium outer phone chassis
			+ SHorizontalBox::Slot().AutoWidth()
			[
				SNew(SBox)
				.WidthOverride(338.f)
				.HeightOverride(614.f)
				[
					SNew(SBorder)
					.BorderImage(MakeRoundBrush(FLinearColor(0.11f, 0.13f, 0.16f, 1.f), 38.f, FLinearColor(0.42f, 0.46f, 0.54f, 1.f), 2.f))
					.Padding(FMargin(6.f))
					[
						// Inner black glass bezel
						SNew(SBorder)
						.BorderImage(MakeRoundBrush(FLinearColor(0.015f, 0.018f, 0.024f, 1.f), 32.f))
						.Padding(FMargin(6.f))
						[
							// OLED smartphone display
							SNew(SBorder)
							.BorderImage(MakeRoundBrush(FLinearColor(0.045f, 0.075f, 0.125f, 1.f), 26.f, FLinearColor(0.18f, 0.28f, 0.42f, 0.85f), 1.f))
							.Padding(FMargin(12.f, 8.f, 12.f, 8.f))
							[
								SNew(SVerticalBox)
								// 1. Live Status Bar + Dynamic Island
								+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(2.f, 0.f, 2.f, 8.f))
								[
									SNew(SHorizontalBox)
									+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
									[
										SNew(STextBlock)
										.Text(this, &SCartelHudWidget::GetPhoneStatusClockText)
										.Font(FontMicro)
										.ColorAndOpacity(FLinearColor(0.95f, 0.97f, 1.0f, 1.f))
									]
									// Dynamic Island pill with camera lens & speaker slit
									+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
									[
										SNew(SBox).WidthOverride(86.f).HeightOverride(19.f)
										[
											SNew(SBorder)
											.BorderImage(MakeRoundBrush(FLinearColor(0.01f, 0.01f, 0.015f, 1.f), 9.5f))
											.Padding(FMargin(8.f, 0.f))
											[
												SNew(SHorizontalBox)
												+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
												[
													SNew(SBox).WidthOverride(30.f).HeightOverride(3.f)
													[ SNew(SBorder).BorderImage(MakeRoundBrush(FLinearColor(0.16f, 0.18f, 0.22f, 1.f), 1.5f)) ]
												]
												+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
												[
													SNew(SBox).WidthOverride(8.f).HeightOverride(8.f)
													[ SNew(SBorder).BorderImage(MakeRoundBrush(FLinearColor(0.09f, 0.18f, 0.34f, 1.f), 4.f, FLinearColor(0.24f, 0.42f, 0.68f, 0.7f), 1.f)) ]
												]
											]
										]
									]
									// Signal bars + 5G + Battery
									+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center).HAlign(HAlign_Right)
									[
										SNew(SHorizontalBox)
										+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Bottom).Padding(FMargin(0.f, 0.f, 2.f, 2.f))
										[ SNew(SBox).WidthOverride(2.5f).HeightOverride(4.f)[ SNew(SBorder).BorderImage(MakeRoundBrush(FLinearColor(0.42f, 0.94f, 0.64f, 1.f), 1.f)) ] ]
										+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Bottom).Padding(FMargin(0.f, 0.f, 2.f, 2.f))
										[ SNew(SBox).WidthOverride(2.5f).HeightOverride(6.f)[ SNew(SBorder).BorderImage(MakeRoundBrush(FLinearColor(0.42f, 0.94f, 0.64f, 1.f), 1.f)) ] ]
										+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Bottom).Padding(FMargin(0.f, 0.f, 2.f, 2.f))
										[ SNew(SBox).WidthOverride(2.5f).HeightOverride(8.f)[ SNew(SBorder).BorderImage(MakeRoundBrush(FLinearColor(0.42f, 0.94f, 0.64f, 1.f), 1.f)) ] ]
										+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Bottom).Padding(FMargin(0.f, 0.f, 4.f, 2.f))
										[ SNew(SBox).WidthOverride(2.5f).HeightOverride(10.f)[ SNew(SBorder).BorderImage(MakeRoundBrush(FLinearColor(0.42f, 0.94f, 0.64f, 1.f), 1.f)) ] ]
										+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
										[ SNew(STextBlock).Text(FText::FromString(TEXT("5G"))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.84f, 0.92f, 0.98f, 1.f)) ]
										+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
										[ SNew(STextBlock).Text(this, &SCartelHudWidget::GetPhoneBatteryText).Font(FontMicro).ColorAndOpacity(FLinearColor(0.50f, 0.94f, 0.66f, 1.f)) ]
									]
								]
								// 2. App Navigation Header (shown inside apps, hidden on Home Screen)
								+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
								[
									SNew(SHorizontalBox)
									.Visibility(this, &SCartelHudWidget::GetPhoneAppHeaderVisibility)
									+ SHorizontalBox::Slot().AutoWidth()
									[
										MakePhoneBtn(TEXT("< Home"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SetPhoneTab(-1); return FReply::Handled(); }), FLinearColor(0.14f, 0.22f, 0.34f, 1.f), 8.f)
									]
									+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center).HAlign(HAlign_Center)
									[
										SNew(STextBlock)
										.Text(this, &SCartelHudWidget::GetPhoneActiveAppTitleText)
										.Font(FontBold)
										.ColorAndOpacity(FLinearColor::White)
									]
									+ SHorizontalBox::Slot().AutoWidth()
									[
										MakePhoneBtn(TEXT("Lock"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->CloseAllDrawers(); return FReply::Handled(); }), FLinearColor(0.32f, 0.16f, 0.18f, 1.f), 8.f)
									]
								]
								// 3. Main Screen Content Area (Home Screen OR Scrollable App Screen)
								+ SVerticalBox::Slot().FillHeight(1.f)
								[
									SNew(SScrollBox)
									// ---- HOME SCREEN (Tab == -1) ----
									+ SScrollBox::Slot()
									[
										SNew(SVerticalBox)
										.Visibility(this, &SCartelHudWidget::GetPhoneHomeVisibility)
										// Hero Lock/Clock Widget Card
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 4.f, 0.f, 10.f))
										[
											SNew(SBorder)
											.BorderImage(MakeRoundBrush(FLinearColor(0.08f, 0.13f, 0.21f, 0.92f), 18.f, FLinearColor(0.28f, 0.44f, 0.66f, 0.50f), 1.f))
											.Padding(FMargin(14.f, 12.f))
											[
												SNew(SVerticalBox)
												+ SVerticalBox::Slot().AutoHeight().HAlign(HAlign_Center)
												[
													SNew(STextBlock)
													.Text(this, &SCartelHudWidget::GetPhoneHeroDateZoneText)
													.Font(FontTiny)
													.ColorAndOpacity(FLinearColor(0.70f, 0.84f, 0.98f, 1.f))
												]
												+ SVerticalBox::Slot().AutoHeight().HAlign(HAlign_Center).Padding(FMargin(0.f, 1.f, 0.f, 4.f))
												[
													SNew(STextBlock)
													.Text(this, &SCartelHudWidget::GetPhoneStatusClockText)
													.Font(FontPhoneClock)
													.ColorAndOpacity(FLinearColor::White)
												]
												+ SVerticalBox::Slot().AutoHeight().HAlign(HAlign_Center)
												[
													SNew(STextBlock)
													.Text(this, &SCartelHudWidget::GetPhoneHeroCashText)
													.Font(FontMicro)
													.ColorAndOpacity(FLinearColor(0.42f, 0.94f, 0.66f, 1.f))
												]
												+ SVerticalBox::Slot().AutoHeight().HAlign(HAlign_Center).Padding(FMargin(0.f, 4.f, 0.f, 0.f))
												[
													SNew(STextBlock)
													.Text(this, &SCartelHudWidget::GetPhoneHeroWantedText)
													.Font(FontMicro)
													.ColorAndOpacity(this, &SCartelHudWidget::GetWantedStarsColor)
												]
											]
										]
										// Daily Market Spike Notification Card
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 14.f))
										[
											SNew(SBorder)
											.BorderImage(MakeRoundBrush(FLinearColor(0.12f, 0.16f, 0.24f, 0.90f), 14.f, FLinearColor(0.96f, 0.72f, 0.18f, 0.55f), 1.f))
											.Padding(FMargin(10.f, 8.f))
											[
												SNew(SVerticalBox)
												+ SVerticalBox::Slot().AutoHeight()
												[
													SNew(STextBlock)
													.Text(FText::FromString(TEXT("STREET ALERT • TODAY")))
													.Font(FontMicro)
													.ColorAndOpacity(FLinearColor(0.98f, 0.80f, 0.26f, 1.f))
												]
												+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 2.f, 0.f, 0.f))
												[
													SNew(STextBlock)
													.Text(this, &SCartelHudWidget::GetPhoneMarketNotifText)
													.Font(FontTiny)
													.AutoWrapText(true)
													.ColorAndOpacity(FLinearColor(0.90f, 0.94f, 0.98f, 1.f))
												]
											]
										]
										// 2x2 Home Screen App Icons
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(6.f, 2.f, 6.f, 16.f))
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).HAlign(HAlign_Center)
											[
												MakeAppTile(TEXT("$"), TEXT("Supply"), FLinearColor(0.12f, 0.52f, 0.32f, 1.f), 0, TAttribute<FText>::Create(TAttribute<FText>::FGetter::CreateSP(this, &SCartelHudWidget::GetPhoneSupplyBadgeText)))
											]
											+ SHorizontalBox::Slot().FillWidth(1.f).HAlign(HAlign_Center)
											[
												MakeAppTile(TEXT("CR"), TEXT("Crew"), FLinearColor(0.16f, 0.38f, 0.68f, 1.f), 1, TAttribute<FText>::Create(TAttribute<FText>::FGetter::CreateSP(this, &SCartelHudWidget::GetPhoneCrewBadgeText)))
											]
										]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(6.f, 0.f, 6.f, 18.f))
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).HAlign(HAlign_Center)
											[
												MakeAppTile(TEXT("TF"), TEXT("Gear & Turf"), FLinearColor(0.62f, 0.22f, 0.20f, 1.f), 2, TAttribute<FText>())
											]
											+ SHorizontalBox::Slot().FillWidth(1.f).HAlign(HAlign_Center)
											[
												MakeAppTile(TEXT("JT"), TEXT("Jobs & Travel"), FLinearColor(0.64f, 0.42f, 0.12f, 1.f), 3, TAttribute<FText>())
											]
										]
										// Quick Phone Shortcuts Row
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 4.f, 0.f, 0.f))
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 5.f, 0.f))
											[ MakePhoneBtn(TEXT("Save"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SaveSlot(1); return FReply::Handled(); }), FLinearColor(0.14f, 0.26f, 0.36f, 1.f), 12.f) ]
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 5.f, 0.f))
											[ MakePhoneBtn(TEXT("Display"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleSettings(); return FReply::Handled(); }), FLinearColor(0.22f, 0.24f, 0.30f, 1.f), 12.f) ]
											+ SHorizontalBox::Slot().FillWidth(1.f)
											[ MakePhoneBtn(TEXT("Help"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleHelp(); return FReply::Handled(); }), FLinearColor(0.18f, 0.28f, 0.48f, 1.f), 12.f) ]
										]
									]
									// ---- APP 0: SUPPLY & ORDERS ----
									+ SScrollBox::Slot()
									[
										SNew(SVerticalBox)
										.Visibility(this, &SCartelHudWidget::GetPhoneTab0Visibility)
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
										[
											SNew(SBorder)
											.BorderImage(MakeRoundBrush(FLinearColor(0.08f, 0.13f, 0.20f, 0.94f), 12.f, FLinearColor(0.26f, 0.46f, 0.40f, 0.45f), 1.f))
											.Padding(FMargin(10.f, 8.f))
											[
												SNew(STextBlock)
												.Text(this, &SCartelHudWidget::GetPhoneSupplyStatusText)
												.Font(FontTiny)
												.AutoWrapText(true)
												.ColorAndOpacity(FLinearColor(0.84f, 0.92f, 0.98f, 1.f))
											]
										]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 5.f))
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("+6 Raw\n$300 Clean"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->OrderRawToDeadDrop(6, 300); return FReply::Handled(); }), FLinearColor(0.12f, 0.46f, 0.28f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("+14 Raw\n$650 Clean"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->OrderRawToDeadDrop(14, 650); return FReply::Handled(); }), FLinearColor(0.12f, 0.46f, 0.28f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f)
											[ MakePhoneBtn(TEXT("+4 Cut\n$120 Clean"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->OrderCuttingAgent(4, 120); return FReply::Handled(); }), FLinearColor(0.42f, 0.22f, 0.56f, 1.f)) ]
										]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Standard\n0 Cut"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SetBatchStrain(ECartelStrain::Standard); return FReply::Handled(); }), FLinearColor(0.20f, 0.24f, 0.30f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Silver Haze\n1 Cut"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SetBatchStrain(ECartelStrain::SilverHaze); return FReply::Handled(); }), FLinearColor(0.16f, 0.40f, 0.48f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f)
											[ MakePhoneBtn(TEXT("Midnight\n2 Cut"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SetBatchStrain(ECartelStrain::MidnightGold); return FReply::Handled(); }), FLinearColor(0.56f, 0.38f, 0.12f, 1.f)) ]
										]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(2.f, 0.f, 0.f, 4.f))
										[ SNew(STextBlock).Text(FText::FromString(TEXT("STREET BUYER MESSAGES"))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.98f, 0.80f, 0.26f, 1.f)) ]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
										[
											SNew(SBorder)
											.BorderImage(MakeRoundBrush(FLinearColor(0.08f, 0.12f, 0.18f, 0.92f), 12.f))
											.Padding(FMargin(9.f, 7.f))
											[
												SNew(STextBlock)
												.Text(this, &SCartelHudWidget::GetOrdersSummaryText)
												.Font(FontTiny)
												.AutoWrapText(true)
												.ColorAndOpacity(FLinearColor(0.90f, 0.94f, 0.98f, 1.f))
											]
										]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(2.f, 0.f, 0.f, 4.f))
										[ SNew(STextBlock).Text(FText::FromString(TEXT("RECENT ACTIVITY"))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.68f, 0.80f, 0.96f, 1.f)) ]
										+ SVerticalBox::Slot().AutoHeight()
										[
											SNew(SBorder)
											.BorderImage(MakeRoundBrush(FLinearColor(0.06f, 0.10f, 0.15f, 0.90f), 12.f))
											.Padding(FMargin(9.f, 7.f))
											[
												SNew(STextBlock)
												.Text(this, &SCartelHudWidget::GetActivityLogText)
												.Font(FontMicro)
												.AutoWrapText(true)
												.ColorAndOpacity(FLinearColor(0.76f, 0.84f, 0.92f, 1.f))
											]
										]
									]
									// ---- APP 1: CREW CONTACTS ----
									+ SScrollBox::Slot()
									[
										SNew(SVerticalBox)
										.Visibility(this, &SCartelHudWidget::GetPhoneTab1Visibility)
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
										[
											SNew(SBorder)
											.BorderImage(MakeRoundBrush(FLinearColor(0.08f, 0.13f, 0.21f, 0.94f), 12.f, FLinearColor(0.28f, 0.46f, 0.72f, 0.45f), 1.f))
											.Padding(FMargin(10.f, 8.f))
											[
												SNew(STextBlock)
												.Text(this, &SCartelHudWidget::GetCrewSummaryText)
												.Font(FontTiny)
												.AutoWrapText(true)
												.ColorAndOpacity(FLinearColor(0.92f, 0.95f, 0.99f, 1.f))
											]
										]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
										[ MakePhoneBtn(TEXT("Hire Kieran • Lookout ($1,500)\n-28% Suspicion Rate"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->HireCrewMember(TEXT("Lookout")); return FReply::Handled(); }), FLinearColor(0.14f, 0.36f, 0.56f, 1.f)) ]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
										[ MakePhoneBtn(TEXT("Hire Dante • Packer ($2,500)\nAuto-packs 4+ Raw/night"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->HireCrewMember(TEXT("Packer")); return FReply::Handled(); }), FLinearColor(0.14f, 0.44f, 0.28f, 1.f)) ]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
										[ MakePhoneBtn(TEXT("Hire Sasha • Runner ($4,000)\nAuto-sells 3+ Bags/night"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->HireCrewMember(TEXT("Runner")); return FReply::Handled(); }), FLinearColor(0.48f, 0.28f, 0.14f, 1.f)) ]
										+ SVerticalBox::Slot().AutoHeight()
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Crew Bonus\n$200 Clean"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BoostCrewMorale(); return FReply::Handled(); }), FLinearColor(0.18f, 0.40f, 0.54f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f)
											[ MakePhoneBtn(TEXT("Bail Out\nBusted Crew"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BailOutCrewMember(TEXT("Any")); return FReply::Handled(); }), FLinearColor(0.46f, 0.22f, 0.54f, 1.f)) ]
										]
									]
									// ---- APP 2: GEAR & TURF DIPLOMACY ----
									+ SScrollBox::Slot()
									[
										SNew(SVerticalBox)
										.Visibility(this, &SCartelHudWidget::GetPhoneTab2Visibility)
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
										[
											SNew(SBorder)
											.BorderImage(MakeRoundBrush(FLinearColor(0.12f, 0.10f, 0.14f, 0.94f), 12.f, FLinearColor(0.66f, 0.28f, 0.28f, 0.45f), 1.f))
											.Padding(FMargin(10.f, 8.f))
											[
												SNew(STextBlock)
												.Text(this, &SCartelHudWidget::GetGearTurfSummaryText)
												.Font(FontMicro)
												.AutoWrapText(true)
												.ColorAndOpacity(FLinearColor(0.92f, 0.94f, 0.98f, 1.f))
											]
										]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(2.f, 0.f, 0.f, 4.f))
										[ SNew(STextBlock).Text(FText::FromString(TEXT("BLACK MARKET GEAR (CLEAN CASH)"))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.45f, 0.85f, 1.0f, 1.f)) ]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 5.f))
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Backpack\n+Capacity"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BuyUpgrade(TEXT("Backpack")); return FReply::Handled(); }), FLinearColor(0.18f, 0.34f, 0.56f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f)
											[ MakePhoneBtn(TEXT("Shoes\n+Sprint"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BuyUpgrade(TEXT("Shoes")); return FReply::Handled(); }), FLinearColor(0.18f, 0.34f, 0.56f, 1.f)) ]
										]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Scrambler\n-Heat Gain"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BuyUpgrade(TEXT("Scrambler")); return FReply::Handled(); }), FLinearColor(0.36f, 0.22f, 0.52f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f)
											[ MakePhoneBtn(TEXT("Security\n+Turf Power"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BuyUpgrade(TEXT("Security")); return FReply::Handled(); }), FLinearColor(0.52f, 0.24f, 0.16f, 1.f)) ]
										]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(2.f, 0.f, 0.f, 4.f))
										[ SNew(STextBlock).Text(FText::FromString(TEXT("RIVAL TURF & DIPLOMACY"))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.96f, 0.42f, 0.34f, 1.f)) ]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 5.f))
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Bribe Alley\n(Redline)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ClaimTurf(TEXT("Alley"), true); return FReply::Handled(); }), FLinearColor(0.16f, 0.44f, 0.28f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f)
											[ MakePhoneBtn(TEXT("War Alley\n(Redline)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ClaimTurf(TEXT("Alley"), false); return FReply::Handled(); }), FLinearColor(0.58f, 0.16f, 0.18f, 1.f)) ]
										]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 5.f))
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Bribe North\n(Jackals)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ClaimTurf(TEXT("North"), true); return FReply::Handled(); }), FLinearColor(0.16f, 0.44f, 0.28f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f)
											[ MakePhoneBtn(TEXT("War North\n(Jackals)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ClaimTurf(TEXT("North"), false); return FReply::Handled(); }), FLinearColor(0.58f, 0.16f, 0.18f, 1.f)) ]
										]
										+ SVerticalBox::Slot().AutoHeight()
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Truce Redline\n$500 / 3d"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->NegotiateTruce(TEXT("Redline")); return FReply::Handled(); }), FLinearColor(0.18f, 0.36f, 0.56f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f)
											[ MakePhoneBtn(TEXT("Truce Jackals\n$500 / 3d"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->NegotiateTruce(TEXT("Jackals")); return FReply::Handled(); }), FLinearColor(0.18f, 0.36f, 0.56f, 1.f)) ]
										]
									]
									// ---- APP 3: JOBS, BRIBES, AIRFIELD & FAST TRAVEL ----
									+ SScrollBox::Slot()
									[
										SNew(SVerticalBox)
										.Visibility(this, &SCartelHudWidget::GetPhoneTab3Visibility)
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
										[
											SNew(SBorder)
											.BorderImage(MakeRoundBrush(FLinearColor(0.08f, 0.13f, 0.20f, 0.94f), 12.f, FLinearColor(0.84f, 0.62f, 0.20f, 0.45f), 1.f))
											.Padding(FMargin(10.f, 8.f))
											[
												SNew(STextBlock)
												.Text(this, &SCartelHudWidget::GetOpsTravelSummaryText)
												.Font(FontMicro)
												.AutoWrapText(true)
												.ColorAndOpacity(FLinearColor(0.88f, 0.94f, 1.0f, 1.f))
											]
										]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(2.f, 0.f, 0.f, 4.f))
										[ SNew(STextBlock).Text(FText::FromString(TEXT("STREET ERRANDS (LOW HEAT, 3/DAY)"))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.98f, 0.80f, 0.24f, 1.f)) ]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Lookout\n+$85"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->RunStreetErrand(TEXT("Lookout")); return FReply::Handled(); }), FLinearColor(0.16f, 0.44f, 0.30f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Courier\n+$120"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->RunStreetErrand(TEXT("Courier")); return FReply::Handled(); }), FLinearColor(0.16f, 0.44f, 0.30f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f)
											[ MakePhoneBtn(TEXT("Repair\n+$160"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->RunStreetErrand(TEXT("Repair")); return FReply::Handled(); }), FLinearColor(0.16f, 0.44f, 0.30f, 1.f)) ]
										]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(2.f, 0.f, 0.f, 4.f))
										[ SNew(STextBlock).Text(FText::FromString(TEXT("SGT. MORALES & CREW OPS"))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.96f, 0.56f, 0.24f, 1.f)) ]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Bribe\nHeat"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BribeCorruptCop(); return FReply::Handled(); }), FLinearColor(0.56f, 0.24f, 0.16f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Bail Out\nCrew"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BailOutCrewMember(TEXT("Any")); return FReply::Handled(); }), FLinearColor(0.46f, 0.22f, 0.54f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f)
											[ MakePhoneBtn(TEXT("Bonus\n$200"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BoostCrewMorale(); return FReply::Handled(); }), FLinearColor(0.20f, 0.42f, 0.56f, 1.f)) ]
										]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(2.f, 0.f, 0.f, 4.f))
										[ SNew(STextBlock).Text(FText::FromString(TEXT("AIRFIELD & SMUGGLING"))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.45f, 0.85f, 1.0f, 1.f)) ]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Hangar\n$45k"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BuyAirportAsset(TEXT("Hangar")); return FReply::Handled(); }), FLinearColor(0.22f, 0.34f, 0.52f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Plane\n$25k"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BuyAirportAsset(TEXT("Plane")); return FReply::Handled(); }), FLinearColor(0.22f, 0.34f, 0.52f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f)
											[ MakePhoneBtn(TEXT("Fly\n5 Bags"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->RunOverseasSmuggling(); return FReply::Handled(); }), FLinearColor(0.56f, 0.38f, 0.12f, 1.f)) ]
										]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(2.f, 0.f, 0.f, 4.f))
										[ SNew(STextBlock).Text(FText::FromString(TEXT("FAST TRAVEL MAP (AUTO-SAVES)"))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.32f, 0.92f, 0.72f, 1.f)) ]
										+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 5.f))
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Main City"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->FastTravelToZone(TEXT("MainCity")); return FReply::Handled(); }), FLinearColor(0.14f, 0.42f, 0.48f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f)
											[ MakePhoneBtn(TEXT("Warehouses"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->FastTravelToZone(TEXT("Warehouses")); return FReply::Handled(); }), FLinearColor(0.14f, 0.42f, 0.48f, 1.f)) ]
										]
										+ SVerticalBox::Slot().AutoHeight()
										[
											SNew(SHorizontalBox)
											+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
											[ MakePhoneBtn(TEXT("Mansion"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->FastTravelToZone(TEXT("Mansion")); return FReply::Handled(); }), FLinearColor(0.14f, 0.42f, 0.48f, 1.f)) ]
											+ SHorizontalBox::Slot().FillWidth(1.f)
											[ MakePhoneBtn(TEXT("Airport"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->FastTravelToZone(TEXT("Airport")); return FReply::Handled(); }), FLinearColor(0.14f, 0.42f, 0.48f, 1.f)) ]
										]
									]
								]
								// 4. Translucent Bottom App Dock
								+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 8.f, 0.f, 6.f))
								[
									SNew(SBorder)
									.BorderImage(MakeRoundBrush(FLinearColor(0.10f, 0.14f, 0.22f, 0.88f), 16.f, FLinearColor(1.f, 1.f, 1.f, 0.12f), 1.f))
									.Padding(FMargin(6.f, 5.f))
									[
										SNew(SHorizontalBox)
										+ SHorizontalBox::Slot().FillWidth(1.f).HAlign(HAlign_Center)
										[ MakeDockIcon(TEXT("HOME"), -1, FLinearColor(0.22f, 0.28f, 0.36f, 1.f)) ]
										+ SHorizontalBox::Slot().FillWidth(1.f).HAlign(HAlign_Center)
										[ MakeDockIcon(TEXT("SUP"), 0, FLinearColor(0.12f, 0.48f, 0.30f, 1.f)) ]
										+ SHorizontalBox::Slot().FillWidth(1.f).HAlign(HAlign_Center)
										[ MakeDockIcon(TEXT("CREW"), 1, FLinearColor(0.16f, 0.38f, 0.64f, 1.f)) ]
										+ SHorizontalBox::Slot().FillWidth(1.f).HAlign(HAlign_Center)
										[ MakeDockIcon(TEXT("TURF"), 2, FLinearColor(0.58f, 0.22f, 0.20f, 1.f)) ]
										+ SHorizontalBox::Slot().FillWidth(1.f).HAlign(HAlign_Center)
										[ MakeDockIcon(TEXT("JOBS"), 3, FLinearColor(0.60f, 0.40f, 0.12f, 1.f)) ]
									]
								]
								// 5. Home Indicator Gesture Bar (tap to return to Home Screen)
								+ SVerticalBox::Slot().AutoHeight().HAlign(HAlign_Center)
								[
									SNew(SBox).WidthOverride(104.f).HeightOverride(6.f)
									[
										SNew(SButton)
										.ButtonStyle(MakePhoneBtnStyle(FLinearColor(0.86f, 0.90f, 0.96f, 0.85f), 3.f, FLinearColor::Transparent, 0.f))
										.OnClicked(FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) { if (Sub->GetPhoneTab() == -1) Sub->CloseAllDrawers(); else Sub->SetPhoneTab(-1); } return FReply::Handled(); }))
									]
								]
							]
						]
					]
				]
			]
			// Right hardware side power/lock button (click to close phone!)
			+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Top).Padding(FMargin(0.f, 150.f, 0.f, 0.f))
			[
				SNew(SBox).WidthOverride(4.f).HeightOverride(52.f)
				[
					SNew(SButton)
					.ButtonStyle(MakePhoneBtnStyle(FLinearColor(0.36f, 0.40f, 0.46f, 1.f), 2.f, FLinearColor::Transparent, 0.f))
					.OnClicked(FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->CloseAllDrawers(); return FReply::Handled(); }))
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
							"1. START CLEAN OR DIRTY: Run low-heat Street Errands (Errands Board / Phone [Tab] -> Jobs & Travel) OR rob pedestrians [E], then buy 2 Raw from Trey ($60).\n"
							"2. MARKET SPIKES (+35%): Check your Phone daily for Demand Spikes (neighborhood + strain) to maximize profits before laundering!\n"
							"3. WANTED STARS (1-5) & BRIBES: Heat raises stars and Officer Bell's chase speed. Wipe Heat or bail out busted crew via Sgt. Morales [E] or Phone.\n"
							"4. DIPLOMACY & CREW: Sign 3-day Truces ($500) to avoid rival skirmishes & earn 25% buyout discounts. Keep Crew Morale 70%+ for +1 overnight bonus.\n"
							"5. FAST TRAVEL & AUTO-SAVE: Progress auto-saves every 45s & at milestones (auto-loads Slot 1). Travel between Main City, Warehouses, Mansion & Airport.\n\n"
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
		TEXT("Day %d  %s%s   |   Heat: %d%%   |   Susp: %d%%   |   L:%s  G:%s  WH:%s  M:%s   |   Save:%s"),
		St.Day,
		*Sub->FormatClock(),
		Sub->IsCurfewActive() ? TEXT(" [CURFEW]") : TEXT(""),
		HeatPct,
		SuspPct,
		St.bOwnsLaundromat ? TEXT("OK") : TEXT("$5k"),
		St.bOwnsGrowHouse ? TEXT("OK") : TEXT("$12k"),
		St.bOwnsWarehouse ? TEXT("OK") : TEXT("$28k"),
		St.bOwnsMansion ? TEXT("OK") : TEXT("$65k"),
		*St.LastAutoSaveLabel));
}

FText SCartelHudWidget::GetWantedStarsText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const FCartelGameState& St = Sub->GetState();
	return FText::FromString(FString::Printf(
		TEXT("Wanted: %s   |   %s"),
		*Sub->GetWantedStarsString(),
		*St.MarketEventTitle));
}

FSlateColor SCartelHudWidget::GetWantedStarsColor() const
{
	if (!Sub.IsValid()) return FSlateColor(FLinearColor(0.84f, 0.88f, 0.94f));
	const int32 Stars = Sub->GetWantedStars();
	if (Stars >= 4) return FSlateColor(FLinearColor(1.0f, 0.24f, 0.24f));
	if (Stars >= 2) return FSlateColor(FLinearColor(1.0f, 0.62f, 0.16f));
	if (Stars == 1) return FSlateColor(FLinearColor(1.0f, 0.86f, 0.24f));
	return FSlateColor(FLinearColor(0.46f, 0.92f, 0.68f));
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
		TEXT("Dead Drop: %d Raw  |  Cut: %d  |  Purity: %d%%\n%s  |  Event: %s"),
		St.DeadDropReadyUnits,
		St.CuttingAgent,
		static_cast<int32>(FMath::RoundToInt(St.MixPurity)),
		*St.MarketEventTitle,
		*St.ActiveEventTitle));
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

EVisibility SCartelHudWidget::GetPhoneHomeVisibility() const
{
	return (Sub.IsValid() && Sub->GetPhoneTab() == -1) ? EVisibility::Visible : EVisibility::Collapsed;
}

EVisibility SCartelHudWidget::GetPhoneAppHeaderVisibility() const
{
	return (Sub.IsValid() && Sub->GetPhoneTab() >= 0) ? EVisibility::Visible : EVisibility::Collapsed;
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

EVisibility SCartelHudWidget::GetPhoneTab3Visibility() const
{
	return (Sub.IsValid() && Sub->GetPhoneTab() == 3) ? EVisibility::Visible : EVisibility::Collapsed;
}

FSlateColor SCartelHudWidget::GetPhoneTabTint(int32 TabIdx) const
{
	const bool bActive = Sub.IsValid() && Sub->GetPhoneTab() == TabIdx;
	return FSlateColor(bActive ? FLinearColor(0.18f, 0.50f, 0.34f, 1.f) : FLinearColor(0.14f, 0.18f, 0.24f, 1.f));
}

FText SCartelHudWidget::GetPhoneStatusClockText() const
{
	return Sub.IsValid() ? FText::FromString(Sub->FormatClock()) : FText::FromString(TEXT("08:00"));
}

FText SCartelHudWidget::GetPhoneHeroDateZoneText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const FCartelGameState& St = Sub->GetState();
	return FText::FromString(FString::Printf(TEXT("DAY %d  •  %s"), St.Day, *St.CurrentZoneName.ToUpper()));
}

FText SCartelHudWidget::GetPhoneHeroCashText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const FCartelGameState& St = Sub->GetState();
	return FText::FromString(FString::Printf(
		TEXT("Dirty %s   •   Clean %s"),
		*UCartelGameSubsystem::FormatMoney(St.CashDirty),
		*UCartelGameSubsystem::FormatMoney(St.CashClean)));
}

FText SCartelHudWidget::GetPhoneHeroWantedText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const int32 Stars = Sub->GetWantedStars();
	if (Stars <= 0) return FText::FromString(TEXT("STATUS: CLEAR"));
	return FText::FromString(FString::Printf(TEXT("WANTED: %s"), *Sub->GetWantedStarsString()));
}

FText SCartelHudWidget::GetPhoneMarketNotifText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const FCartelGameState& St = Sub->GetState();
	return FText::FromString(FString::Printf(TEXT("%s\nEvent: %s"), *St.MarketEventTitle, *St.ActiveEventTitle));
}

FText SCartelHudWidget::GetPhoneSupplyBadgeText() const
{
	if (!Sub.IsValid()) return FText::FromString(TEXT("0"));
	int32 Waiting = 0;
	for (const FCartelBuyerOrder& O : Sub->GetState().Orders)
	{
		if (!O.bCompleted) ++Waiting;
	}
	return FText::AsNumber(Waiting);
}

FText SCartelHudWidget::GetPhoneCrewBadgeText() const
{
	if (!Sub.IsValid()) return FText::FromString(TEXT("0"));
	if (Sub->HasAnyBustedCrew()) return FText::FromString(TEXT("!"));
	const FCartelGameState& St = Sub->GetState();
	const int32 Active = (St.bCrewLookoutHired ? 1 : 0) + (St.bCrewPackerHired ? 1 : 0) + (St.bCrewRunnerHired ? 1 : 0);
	return FText::AsNumber(Active);
}

FText SCartelHudWidget::GetPhoneActiveAppTitleText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	switch (Sub->GetPhoneTab())
	{
	case 0: return FText::FromString(TEXT("Supply & Deals"));
	case 1: return FText::FromString(TEXT("Crew Contacts"));
	case 2: return FText::FromString(TEXT("Gear & Turf"));
	case 3: return FText::FromString(TEXT("Jobs & Travel"));
	default: return FText::FromString(TEXT("Burner OS"));
	}
}

FText SCartelHudWidget::GetPhoneBatteryText() const
{
	if (!Sub.IsValid()) return FText::FromString(TEXT("96%"));
	const double Hour = FMath::Clamp(Sub->GetState().TimeOfDayHours, 0.0, 24.0);
	const int32 Pct = FMath::Clamp(static_cast<int32>(FMath::RoundToInt(98.0 - (Hour / 24.0) * 52.0)), 22, 99);
	return FText::FromString(FString::Printf(TEXT("%d%%"), Pct));
}

FText SCartelHudWidget::GetCrewSummaryText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const FCartelGameState& St = Sub->GetState();
	auto CrewStatus = [](bool bHired, bool bBusted, const TCHAR* RoleDesc, const TCHAR* CostDesc) -> FString {
		if (!bHired) return CostDesc;
		if (bBusted) return TEXT("BUSTED — Bail out in Jobs & Travel!");
		return RoleDesc;
	};
	return FText::FromString(FString::Printf(
		TEXT("Morale: %d%% (%s)\n• Kieran (Lookout): %s\n• Dante (Packer): %s\n• Sasha (Runner): %s"),
		St.CrewMorale,
		St.CrewMorale >= 70 ? TEXT("+1 overnight bonus active") : TEXT("boost in Jobs & Travel"),
		*CrewStatus(St.bCrewLookoutHired, St.bCrewLookoutBusted, TEXT("ACTIVE (-28% Suspicion)"), TEXT("AVAILABLE ($1,500 Clean)")),
		*CrewStatus(St.bCrewPackerHired, St.bCrewPackerBusted, TEXT("ACTIVE (Auto-packs 4+ Raw/night)"), TEXT("AVAILABLE ($2,500 Clean)")),
		*CrewStatus(St.bCrewRunnerHired, St.bCrewRunnerBusted, TEXT("ACTIVE (Auto-sells 3+ Bags/night)"), TEXT("AVAILABLE ($4,000 Clean)"))));
}

FText SCartelHudWidget::GetGearTurfSummaryText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const FCartelGameState& St = Sub->GetState();
	const int32 Power = St.Reputation + St.SecurityLevel * 3 + (St.bCrewLookoutHired && !St.bCrewLookoutBusted ? 2 : 0) + (St.bCrewRunnerHired && !St.bCrewRunnerBusted ? 2 : 0);
	return FText::FromString(FString::Printf(
		TEXT("Backpack Lv%d (Cap %d)  |  Shoes Lv%d  |  Scrambler Lv%d (%d%% Heat)  |  Security Lv%d (Power %d)\nRedline (Alley): %s  Standing %d/100 (Truce %dd, Buyout %s)\nJackals (North): %s  Standing %d/100 (Truce %dd, Buyout %s)"),
		St.BackpackLevel,
		Sub->GetCarryCapacity(),
		St.ShoeLevel,
		St.ScramblerLevel,
		static_cast<int32>(FMath::RoundToInt(Sub->GetHeatMultiplier() * 100.0)),
		St.SecurityLevel,
		Power,
		St.bTurfAlleyOwned ? TEXT("OWNED") : TEXT("RIVAL"),
		St.RedlineStanding,
		St.RedlineTruceDays,
		*UCartelGameSubsystem::FormatMoney(Sub->GetTurfBribeCost(TEXT("Alley"))),
		St.bTurfNorthOwned ? TEXT("OWNED") : TEXT("RIVAL"),
		St.JackalsStanding,
		St.JackalsTruceDays,
		*UCartelGameSubsystem::FormatMoney(Sub->GetTurfBribeCost(TEXT("North")))));
}

FText SCartelHudWidget::GetOpsTravelSummaryText() const
{
	return Sub.IsValid() ? FText::FromString(Sub->GetOpsAndTravelSummary()) : FText::GetEmpty();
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
