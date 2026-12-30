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

const FSlateBrush* SCartelHudWidget::MakeRoundBrush(const FLinearColor& Fill, float Radius, const FLinearColor& Outline, float OutlineWidth)
{
	TSharedPtr<FSlateRoundedBoxBrush> Brush = (OutlineWidth > 0.f)
		? MakeShared<FSlateRoundedBoxBrush>(Fill, Radius, Outline, OutlineWidth)
		: MakeShared<FSlateRoundedBoxBrush>(Fill, Radius);
	PhoneBrushes.Add(Brush);
	return Brush.Get();
}

const FButtonStyle* SCartelHudWidget::MakePhoneBtnStyle(const FLinearColor& Fill, float Radius, const FLinearColor& Outline, float OutlineWidth)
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
}

TSharedRef<SWidget> SCartelHudWidget::MakePhoneBtn(const FString& Label, FOnClicked OnClick, const FLinearColor& Tint, float Radius)
{
	const FSlateFontInfo FontMicro = FCoreStyle::GetDefaultFontStyle("Bold", 8);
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
}

TSharedRef<SWidget> SCartelHudWidget::MakeBtn(const FString& Label, FOnClicked OnClick, const FLinearColor& Tint)
{
	const FSlateFontInfo FontTiny = FCoreStyle::GetDefaultFontStyle("Regular", 9);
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
}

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

	// Allocate reusable rounded brushes once (zero per-frame / per-rebuild allocation!)
	HudPanelBrush = MakeShared<FSlateRoundedBoxBrush>(FLinearColor(0.045f, 0.06f, 0.088f, 0.96f), 14.f, FLinearColor(0.92f, 0.72f, 0.24f, 0.35f), 1.4f);
	HudCardBrush = MakeShared<FSlateRoundedBoxBrush>(FLinearColor(0.055f, 0.075f, 0.11f, 0.88f), 10.f, FLinearColor(1.f, 1.f, 1.f, 0.12f), 1.0f);
	HudSubCardBrush = MakeShared<FSlateRoundedBoxBrush>(FLinearColor(0.085f, 0.11f, 0.155f, 0.92f), 8.f, FLinearColor(1.f, 1.f, 1.f, 0.08f), 1.0f);
	HudEmblemBrush = MakeShared<FSlateRoundedBoxBrush>(FLinearColor(0.075f, 0.062f, 0.032f, 0.94f), 10.f, FLinearColor(0.96f, 0.74f, 0.20f, 0.85f), 1.8f);
	HudDirtyBrush = MakeShared<FSlateRoundedBoxBrush>(FLinearColor(0.05f, 0.16f, 0.095f, 0.92f), 9.f, FLinearColor(0.24f, 0.86f, 0.44f, 0.65f), 1.2f);
	HudCleanBrush = MakeShared<FSlateRoundedBoxBrush>(FLinearColor(0.16f, 0.13f, 0.04f, 0.92f), 9.f, FLinearColor(0.98f, 0.78f, 0.22f, 0.65f), 1.2f);
	HudAvatarWhiteBrush = MakeShared<FSlateRoundedBoxBrush>(FLinearColor::White, 8.f, FLinearColor(1.f, 1.f, 1.f, 0.25f), 1.0f);
	HudBarWhiteBrush = MakeShared<FSlateRoundedBoxBrush>(FLinearColor::White, 3.f);
	HudPillWhiteBrush = MakeShared<FSlateRoundedBoxBrush>(FLinearColor::White, 7.f, FLinearColor(1.f, 1.f, 1.f, 0.16f), 1.0f);

	auto MakeHeatSegment = [&](int32 Idx) {
		return SNew(SBox)
			.WidthOverride(13.f)
			.HeightOverride(11.f)
			[
				SNew(SBorder)
				.BorderImage(HudBarWhiteBrush.Get())
				.BorderBackgroundColor(this, &SCartelHudWidget::GetHeatSegmentColor, Idx)
			];
	};

	auto MakeNavPill = [&](const FString& Label, FOnClicked OnClick, const FLinearColor& Fill, const FLinearColor& Outline, TAttribute<FText> BadgeAttr) {
		return SNew(SOverlay)
			+ SOverlay::Slot()
			[
				SNew(SButton)
				.ButtonStyle(MakePhoneBtnStyle(Fill, 9.f, Outline, 1.2f))
				.OnClicked(OnClick)
				.ContentPadding(FMargin(12.f, 7.f))
				[
					SNew(STextBlock)
					.Text(FText::FromString(Label))
					.Font(FontMicro)
					.ColorAndOpacity(FLinearColor(0.96f, 0.97f, 0.99f, 1.f))
				]
			]
			+ SOverlay::Slot().HAlign(HAlign_Right).VAlign(VAlign_Top).Padding(FMargin(0.f, -4.f, -4.f, 0.f))
			[
				SNew(SBorder)
				.Visibility(BadgeAttr.IsBound() ? EVisibility::HitTestInvisible : EVisibility::Collapsed)
				.BorderImage(MakeRoundBrush(FLinearColor(0.90f, 0.22f, 0.20f, 1.f), 6.f, FLinearColor(0.03f, 0.04f, 0.06f, 1.f), 1.f))
				.Padding(FMargin(4.f, 1.f))
				[
					SNew(STextBlock)
					.Text(BadgeAttr)
					.Font(FontMicro)
					.ColorAndOpacity(FLinearColor::White)
				]
			];
	};

	auto MakeQuickTile = [&](const FString& Icon, const FString& Label, const FLinearColor& Bg, const FLinearColor& Accent, FOnClicked OnClick) {
		return SNew(SBox)
			.WidthOverride(92.f)
			.HeightOverride(58.f)
			[
				SNew(SButton)
				.ButtonStyle(MakePhoneBtnStyle(Bg, 10.f, Accent, 1.2f))
				.OnClicked(OnClick)
				.HAlign(HAlign_Center)
				.VAlign(VAlign_Center)
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight().HAlign(HAlign_Center)
					[
						SNew(STextBlock)
						.Text(FText::FromString(Icon))
						.Font(FontBold)
						.ColorAndOpacity(Accent)
						.Justification(ETextJustify::Center)
					]
					+ SVerticalBox::Slot().AutoHeight().HAlign(HAlign_Center).Padding(FMargin(0.f, 2.f, 0.f, 0.f))
					[
						SNew(STextBlock)
						.Text(FText::FromString(Label))
						.Font(FontMicro)
						.ColorAndOpacity(FLinearColor(0.95f, 0.97f, 0.99f, 1.f))
						.Justification(ETextJustify::Center)
					]
				]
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

		// =====================================================================
		// Top Command Bar (reference-inspired: emblem, cash tiles, heat bar, nav pills)
		// =====================================================================
		+ SOverlay::Slot()
		.HAlign(HAlign_Fill)
		.VAlign(VAlign_Top)
		.Padding(FMargin(14.f, 10.f))
		[
			SNew(SVerticalBox)
			// Row 1: Main sleek bar
			+ SVerticalBox::Slot().AutoHeight()
			[
				SNew(SHorizontalBox)
				// Gold-bordered Logo Emblem
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 10.f, 0.f))
				[
					SNew(SBorder)
					.BorderImage(HudEmblemBrush.Get())
					.Padding(FMargin(12.f, 6.f))
					[
						SNew(SVerticalBox)
						+ SVerticalBox::Slot().AutoHeight()
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("CARTEL LIFE 3D")))
							.Font(FontTitle)
							.ColorAndOpacity(FLinearColor(0.99f, 0.80f, 0.26f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight()
						[
							SNew(STextBlock)
							.Text(this, &SCartelHudWidget::GetHudTopMetaText)
							.Font(FontMicro)
							.ColorAndOpacity(FLinearColor(0.76f, 0.83f, 0.92f, 1.f))
						]
					]
				]
				// DIRTY CASH tile (emerald)
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 8.f, 0.f))
				[
					SNew(SBorder)
					.BorderImage(HudDirtyBrush.Get())
					.Padding(FMargin(12.f, 5.f))
					[
						SNew(SVerticalBox)
						+ SVerticalBox::Slot().AutoHeight()
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("DIRTY CASH")))
							.Font(FontMicro)
							.ColorAndOpacity(FLinearColor(0.45f, 0.94f, 0.62f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight()
						[
							SNew(STextBlock)
							.Text(this, &SCartelHudWidget::GetDirtyCashText)
							.Font(FontBold)
							.ColorAndOpacity(FLinearColor::White)
						]
					]
				]
				// CLEAN CASH tile (gold)
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 10.f, 0.f))
				[
					SNew(SBorder)
					.BorderImage(HudCleanBrush.Get())
					.Padding(FMargin(12.f, 5.f))
					[
						SNew(SVerticalBox)
						+ SVerticalBox::Slot().AutoHeight()
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("CLEAN CASH")))
							.Font(FontMicro)
							.ColorAndOpacity(FLinearColor(0.99f, 0.84f, 0.34f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight()
						[
							SNew(STextBlock)
							.Text(this, &SCartelHudWidget::GetCleanCashText)
							.Font(FontBold)
							.ColorAndOpacity(FLinearColor::White)
						]
					]
				]
				// Segmented Heat Level shield meter
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 10.f, 0.f))
				[
					SNew(SBorder)
					.BorderImage(HudCardBrush.Get())
					.Padding(FMargin(10.f, 5.f))
					[
						SNew(SVerticalBox)
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 3.f))
						[
							SNew(SHorizontalBox)
							+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 6.f, 0.f))
							[
								SNew(STextBlock)
								.Text(this, &SCartelHudWidget::GetHeatLevelLabelText)
								.Font(FontMicro)
								.ColorAndOpacity(this, &SCartelHudWidget::GetWantedStarsColor)
							]
							+ SHorizontalBox::Slot().AutoWidth()
							[
								SNew(STextBlock)
								.Text(this, &SCartelHudWidget::GetWantedStarsText)
								.Font(FontMicro)
								.ColorAndOpacity(this, &SCartelHudWidget::GetWantedStarsColor)
							]
						]
						+ SVerticalBox::Slot().AutoHeight()
						[
							SNew(SHorizontalBox)
							+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(1.5f, 0.f)) [ MakeHeatSegment(0) ]
							+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(1.5f, 0.f)) [ MakeHeatSegment(1) ]
							+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(1.5f, 0.f)) [ MakeHeatSegment(2) ]
							+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(1.5f, 0.f)) [ MakeHeatSegment(3) ]
							+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(1.5f, 0.f)) [ MakeHeatSegment(4) ]
							+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(1.5f, 0.f)) [ MakeHeatSegment(5) ]
							+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(1.5f, 0.f)) [ MakeHeatSegment(6) ]
							+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(1.5f, 0.f)) [ MakeHeatSegment(7) ]
						]
					]
				]
				// Flexible spacer
				+ SHorizontalBox::Slot().FillWidth(1.f)
				[
					SNew(SBox)
				]
				// Primary Navigation Pills (direct hotkeys [1]-[4], [M] Map, [N] Next Day, [Alt] Cursor — no phone needed!)
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 5.f, 0.f))
				[
					MakeNavPill(TEXT("PROPERTIES [1]"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleProperties(); return FReply::Handled(); }),
						FLinearColor(0.11f, 0.16f, 0.24f, 0.96f), FLinearColor(0.38f, 0.66f, 0.96f, 0.55f), TAttribute<FText>())
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 5.f, 0.f))
				[
					MakeNavPill(TEXT("RECRUITS [2]"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleRecruits(); return FReply::Handled(); }),
						FLinearColor(0.10f, 0.22f, 0.18f, 0.96f), FLinearColor(0.30f, 0.88f, 0.58f, 0.60f),
						TAttribute<FText>::Create(TAttribute<FText>::FGetter::CreateSP(this, &SCartelHudWidget::GetRecruitsBadgeText)))
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 5.f, 0.f))
				[
					MakeNavPill(TEXT("MAP [M]"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleRoutes(); return FReply::Handled(); }),
						FLinearColor(0.18f, 0.15f, 0.08f, 0.96f), FLinearColor(0.96f, 0.76f, 0.24f, 0.68f), TAttribute<FText>())
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 5.f, 0.f))
				[
					MakeNavPill(TEXT("TURF [4]"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleTurfWars(); return FReply::Handled(); }),
						FLinearColor(0.26f, 0.09f, 0.10f, 0.96f), FLinearColor(0.96f, 0.30f, 0.28f, 0.68f),
						TAttribute<FText>::Create(TAttribute<FText>::FGetter::CreateSP(this, &SCartelHudWidget::GetTurfBadgeText)))
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
				[
					MakeNavPill(TEXT("NEXT DAY [N]"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SleepNextDay(); return FReply::Handled(); }),
						FLinearColor(0.16f, 0.12f, 0.26f, 0.96f), FLinearColor(0.72f, 0.54f, 0.98f, 0.68f), TAttribute<FText>())
				]
				// Compact utility cluster
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
				[
					SNew(SButton)
					.ButtonStyle(MakePhoneBtnStyle(FLinearColor(0.14f, 0.18f, 0.26f, 0.96f), 8.f, FLinearColor(0.55f, 0.72f, 0.96f, 0.5f), 1.f))
					.OnClicked(FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleCursorMode(); return FReply::Handled(); }))
					[
						SNew(STextBlock)
						.Text(this, &SCartelHudWidget::GetCursorToggleText)
						.Font(FontMicro)
						.ColorAndOpacity(this, &SCartelHudWidget::GetCursorToggleColor)
					]
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
				[
					MakePhoneBtn(TEXT("Phone [Tab]"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->TogglePhone(); return FReply::Handled(); }), FLinearColor(0.14f, 0.42f, 0.28f, 1.f), 8.f)
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
				[
					MakePhoneBtn(TEXT("[O]"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleSettings(); return FReply::Handled(); }), FLinearColor(0.20f, 0.22f, 0.28f, 1.f), 8.f)
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
				[
					MakePhoneBtn(TEXT("[F1]"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleHelp(); return FReply::Handled(); }), FLinearColor(0.16f, 0.30f, 0.52f, 1.f), 8.f)
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
				[
					MakePhoneBtn(TEXT("DEV"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleDevPanel(); return FReply::Handled(); }), FLinearColor(0.46f, 0.26f, 0.12f, 1.f), 8.f)
				]
			]
			// Row 2: Slim status strip (Objective + Pack/Raw/Bags/Strain + FPS + Suspicion bar)
			+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 5.f, 0.f, 0.f))
			[
				SNew(SHorizontalBox)
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 8.f, 0.f))
				[
					SNew(SBorder)
					.BorderImage(HudSubCardBrush.Get())
					.Padding(FMargin(10.f, 4.f))
					.Visibility(EVisibility::HitTestInvisible)
					[
						SNew(STextBlock)
						.Text(this, &SCartelHudWidget::GetObjectiveCompassText)
						.Font(FontMicro)
						.ColorAndOpacity(FLinearColor(1.0f, 0.84f, 0.26f, 1.f))
					]
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 8.f, 0.f))
				[
					SNew(SBorder)
					.BorderImage(HudSubCardBrush.Get())
					.Padding(FMargin(10.f, 4.f))
					.Visibility(EVisibility::HitTestInvisible)
					[
						SNew(STextBlock)
						.Text(this, &SCartelHudWidget::GetTopStatsText)
						.Font(FontMicro)
						.ColorAndOpacity(FLinearColor(0.84f, 0.89f, 0.95f, 1.f))
					]
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
				[
					SNew(SBox)
					.Visibility(this, &SCartelHudWidget::GetSuspicionVisibility)
					.HeightOverride(10.f)
					.WidthOverride(190.f)
					[
						SNew(SProgressBar)
						.Percent(this, &SCartelHudWidget::GetSuspicionFraction)
						.FillColorAndOpacity(this, &SCartelHudWidget::GetSuspicionBarColor)
					]
				]
				+ SHorizontalBox::Slot().FillWidth(1.f)
				[
					SNew(SBox)
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
				[
					SNew(SBorder)
					.BorderImage(HudSubCardBrush.Get())
					.Padding(FMargin(9.f, 3.f))
					.Visibility(EVisibility::HitTestInvisible)
					[
						SNew(STextBlock)
						.Text(this, &SCartelHudWidget::GetFpsText)
						.Font(FontMicro)
						.ColorAndOpacity(FLinearColor(0.42f, 0.92f, 0.60f, 1.f))
					]
				]
			]
		]

		// Toast Alert banner (top-center, clears top bar)
		+ SOverlay::Slot()
		.HAlign(HAlign_Center)
		.VAlign(VAlign_Top)
		.Padding(FMargin(0.f, 98.f, 0.f, 0.f))
		[
			SNew(SBorder)
			.Visibility(this, &SCartelHudWidget::GetToastVisibility)
			.BorderImage(HudPillWhiteBrush.Get())
			.BorderBackgroundColor(this, &SCartelHudWidget::GetToastBorderColor)
			.Padding(FMargin(2.f))
			[
				SNew(SBorder)
				.BorderImage(HudCardBrush.Get())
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

		// Bottom-left Proximity Recruit Cards (max 3 shown to avoid clutter!) + controls strip
		+ SOverlay::Slot()
		.HAlign(HAlign_Left)
		.VAlign(VAlign_Bottom)
		.Padding(FMargin(14.f, 12.f))
		[
			SNew(SVerticalBox)
			// Proximity recruit portraits row (hidden while any drawer is open)
			+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
			[
				SNew(SHorizontalBox)
				.Visibility(this, &SCartelHudWidget::GetHudOverlayChipsVisibility)
				+ SHorizontalBox::Slot().AutoWidth()
				[
					SAssignNew(ProximityRecruitsBox, SHorizontalBox)
				]
				+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(4.f, 0.f, 0.f, 0.f))
				[
					SNew(SButton)
					.Visibility(this, &SCartelHudWidget::GetMoreRecruitsVisibility)
					.ButtonStyle(MakePhoneBtnStyle(FLinearColor(0.08f, 0.14f, 0.22f, 0.92f), 9.f, FLinearColor(0.42f, 0.78f, 0.98f, 0.55f), 1.2f))
					.OnClicked(FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleRecruits(); return FReply::Handled(); }))
					.ContentPadding(FMargin(10.f, 12.f))
					[
						SNew(STextBlock)
						.Text(this, &SCartelHudWidget::GetMoreRecruitsBadgeText)
						.Font(FontMicro)
						.ColorAndOpacity(FLinearColor(0.76f, 0.92f, 1.0f, 1.f))
					]
				]
			]
			// Compact Next Step + Keybind strip
			+ SVerticalBox::Slot().AutoHeight()
			[
				SNew(SBorder)
				.BorderImage(HudCardBrush.Get())
				.Padding(FMargin(12.f, 6.f))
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
						.Text(FText::FromString(TEXT("WASD Move | E Interact | F Car | [1-4] Tabs | [M] Map | [N] Next Day | [Alt]/[G] Cursor | [Tab] Phone | F5 Save")))
						.Font(FontMicro)
						.ColorAndOpacity(FLinearColor(0.70f, 0.77f, 0.86f, 1.f))
					]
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
		[ BuildPhoneOverlay() ]

		+ SOverlay::Slot()
		[ BuildModalsOverlay() ]

		+ SOverlay::Slot()
		[ BuildEmpireDrawersOverlay() ]

		// =====================================================================
		// Bottom-Right Quick Action Tiles (next to Minimap, reference-inspired)
		// =====================================================================
		+ SOverlay::Slot()
		.HAlign(HAlign_Right)
		.VAlign(VAlign_Bottom)
		.Padding(FMargin(0.f, 0.f, 160.f, 14.f))
		[
			SNew(SHorizontalBox)
			.Visibility(this, &SCartelHudWidget::GetHudOverlayChipsVisibility)
			+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 8.f, 0.f))
			[
				MakeQuickTile(TEXT("MAP [M]"), TEXT("WORLD MAP"), FLinearColor(0.06f, 0.11f, 0.18f, 0.92f), FLinearColor(0.40f, 0.78f, 1.0f, 0.75f),
					FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleRoutes(); return FReply::Handled(); }))
			]
			+ SHorizontalBox::Slot().AutoWidth().Padding(FMargin(0.f, 0.f, 8.f, 0.f))
			[
				MakeQuickTile(TEXT("OPS"), TEXT("FRONTS"), FLinearColor(0.12f, 0.11f, 0.06f, 0.92f), FLinearColor(0.98f, 0.78f, 0.24f, 0.75f),
					FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleProperties(); return FReply::Handled(); }))
			]
			+ SHorizontalBox::Slot().AutoWidth()
			[
				MakeQuickTile(TEXT("CREW"), TEXT("MANAGE CREW"), FLinearColor(0.06f, 0.14f, 0.11f, 0.92f), FLinearColor(0.36f, 0.92f, 0.62f, 0.75f),
					FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleRecruits(); return FReply::Handled(); }))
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
			.WidthOverride(136.f)
			.HeightOverride(136.f)
			.Visibility(this, &SCartelHudWidget::GetMinimapVisibility)
			[
				SNew(SButton)
				.ButtonStyle(MakePhoneBtnStyle(FLinearColor(0.04f, 0.06f, 0.09f, 0.88f), 8.f, FLinearColor(0.96f, 0.76f, 0.24f, 0.55f), 1.4f))
				.ContentPadding(FMargin(2.f))
				.OnClicked(FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleRoutes(); return FReply::Handled(); }))
				[
					SNew(SOverlay)
					+ SOverlay::Slot().HAlign(HAlign_Center).VAlign(VAlign_Fill)
					[
						SNew(SBox).WidthOverride(14.f)
						[ SNew(SBorder).BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush")).BorderBackgroundColor(FLinearColor(0.16f, 0.18f, 0.22f, 0.72f)) ]
					]
					+ SOverlay::Slot().HAlign(HAlign_Center).VAlign(VAlign_Center)
					[ SAssignNew(MapCarDot, SBorder).BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush")).BorderBackgroundColor(FLinearColor(0.26f, 0.88f, 1.0f, 1.f)).Padding(FMargin(3.f)) ]
					+ SOverlay::Slot().HAlign(HAlign_Center).VAlign(VAlign_Center)
					[ SAssignNew(MapCopDot0, SBorder).BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush")).BorderBackgroundColor(FLinearColor(0.98f, 0.22f, 0.22f, 1.f)).Padding(FMargin(3.f)) ]
					+ SOverlay::Slot().HAlign(HAlign_Center).VAlign(VAlign_Center)
					[ SAssignNew(MapCopDot1, SBorder).BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush")).BorderBackgroundColor(FLinearColor(0.98f, 0.22f, 0.22f, 1.f)).Padding(FMargin(3.f)) ]
					+ SOverlay::Slot().HAlign(HAlign_Center).VAlign(VAlign_Center)
					[ SAssignNew(MapObjectiveDot, SBorder).BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush")).BorderBackgroundColor(FLinearColor(1.0f, 0.84f, 0.16f, 1.f)).Padding(FMargin(4.5f)) ]
					+ SOverlay::Slot().HAlign(HAlign_Center).VAlign(VAlign_Center)
					[ SAssignNew(MapPlayerDot, SBorder).BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush")).BorderBackgroundColor(FLinearColor(0.32f, 0.96f, 0.62f, 1.f)).Padding(FMargin(3.5f)) ]
					+ SOverlay::Slot().HAlign(HAlign_Left).VAlign(VAlign_Top).Padding(FMargin(4.f, 2.f))
					[ SNew(STextBlock).Text(FText::FromString(TEXT("N"))).Font(FontTiny).ColorAndOpacity(FLinearColor(0.75f, 0.82f, 0.90f, 0.85f)) ]
					+ SOverlay::Slot().HAlign(HAlign_Center).VAlign(VAlign_Bottom).Padding(FMargin(0.f, 0.f, 0.f, 2.f))
					[ SNew(STextBlock).Text(FText::FromString(TEXT("MAP [M]"))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.98f, 0.84f, 0.30f, 0.92f)) ]
				]
			]
		]
	];

	RebuildDynamicPanels();
}

TSharedRef<SWidget> SCartelHudWidget::BuildPhoneOverlay()
{
	const FSlateFontInfo FontPhoneClock = FCoreStyle::GetDefaultFontStyle("Bold", 30);
	const FSlateFontInfo FontPhoneIcon = FCoreStyle::GetDefaultFontStyle("Bold", 16);
	const FSlateFontInfo FontBold = FCoreStyle::GetDefaultFontStyle("Bold", 11);
	const FSlateFontInfo FontTiny = FCoreStyle::GetDefaultFontStyle("Regular", 9);
	const FSlateFontInfo FontMicro = FCoreStyle::GetDefaultFontStyle("Bold", 8);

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

	return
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
	;
}

TSharedRef<SWidget> SCartelHudWidget::BuildModalsOverlay()
{
	const FSlateFontInfo FontTitle = FCoreStyle::GetDefaultFontStyle("Bold", 15);
	const FSlateFontInfo FontBold = FCoreStyle::GetDefaultFontStyle("Bold", 11);
	const FSlateFontInfo FontSmall = FCoreStyle::GetDefaultFontStyle("Regular", 10);
	const FSlateFontInfo FontTiny = FCoreStyle::GetDefaultFontStyle("Regular", 9);

	return SNew(SOverlay)
		.Visibility(EVisibility::SelfHitTestInvisible)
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
							"Controls: WASD Move/Drive | Mouse Look | Shift Sprint | C Crouch | E Interact | F Car | V 1st/3rd | [1] Properties | [2] Recruits | [3]/[M] Map | [4] Turf | [N] Next Day | [Alt]/[G] Cursor | [O] Settings | [Tab] Phone | F1 Help | F2 Dev | F5 Save | F9 Load")))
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
	;
}

TSharedRef<SWidget> SCartelHudWidget::BuildEmpireDrawersOverlay()
{
	const FSlateFontInfo FontTitle = FCoreStyle::GetDefaultFontStyle("Bold", 15);
	const FSlateFontInfo FontSmall = FCoreStyle::GetDefaultFontStyle("Regular", 10);
	const FSlateFontInfo FontTiny = FCoreStyle::GetDefaultFontStyle("Regular", 9);
	const FSlateFontInfo FontMicro = FCoreStyle::GetDefaultFontStyle("Bold", 8);

	return SNew(SOverlay)
		.Visibility(EVisibility::SelfHitTestInvisible)
		// =====================================================================
		// RECRUITS / MANAGE CREW Drawer (Full Roster + Rich Citizen Market)
		// =====================================================================
		+ SOverlay::Slot()
		.HAlign(HAlign_Center)
		.VAlign(VAlign_Center)
		[
			SNew(SBox)
			.WidthOverride(820.f)
			.MaxDesiredHeight(610.f)
			.Visibility(this, &SCartelHudWidget::GetRecruitsVisibility)
			[
				SNew(SBorder)
				.BorderImage(HudPanelBrush.Get())
				.Padding(FMargin(18.f))
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
						[
							SNew(SVerticalBox)
							+ SVerticalBox::Slot().AutoHeight()
							[
								SNew(STextBlock)
								.Text(FText::FromString(TEXT("RECRUITS & CITIZEN ROSTER")))
								.Font(FontTitle)
								.ColorAndOpacity(FLinearColor(0.38f, 0.94f, 0.66f, 1.f))
							]
							+ SVerticalBox::Slot().AutoHeight()
							[
								SNew(STextBlock)
								.Text(this, &SCartelHudWidget::GetRecruitsHeaderText)
								.Font(FontTiny)
								.ColorAndOpacity(FLinearColor(0.80f, 0.88f, 0.95f, 1.f))
							]
						]
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[
							MakePhoneBtn(TEXT("Refresh Citizens"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->RefreshAvailableCitizens(); return FReply::Handled(); }), FLinearColor(0.16f, 0.34f, 0.56f, 1.f), 8.f)
						]
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
						[
							MakePhoneBtn(TEXT("Close"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->CloseAllDrawers(); return FReply::Handled(); }), FLinearColor(0.24f, 0.28f, 0.36f, 1.f), 8.f)
						]
					]
					+ SVerticalBox::Slot().FillHeight(1.f)
					[
						SNew(SScrollBox)
						+ SScrollBox::Slot().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("HIRED CREW ROSTER  (Only 3 nearest/bodyguards show on main HUD)")))
							.Font(FontMicro)
							.ColorAndOpacity(FLinearColor(0.98f, 0.82f, 0.28f, 1.f))
						]
						+ SScrollBox::Slot().Padding(FMargin(0.f, 0.f, 0.f, 12.f))
						[
							SAssignNew(RecruitsRosterBox, SVerticalBox)
						]
						+ SScrollBox::Slot().Padding(FMargin(0.f, 4.f, 0.f, 6.f))
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("STREET CITIZENS & EXECUTIVE PROSPECTS  (Destitute -> Tycoon)")))
							.Font(FontMicro)
							.ColorAndOpacity(FLinearColor(0.45f, 0.84f, 1.0f, 1.f))
						]
						+ SScrollBox::Slot()
						[
							SAssignNew(CitizensMarketBox, SVerticalBox)
						]
					]
				]
			]
		]

		// =====================================================================
		// TURF WARS / TAKEOVER PLOTS Drawer (Endless Rival Waves + Transfers)
		// =====================================================================
		+ SOverlay::Slot()
		.HAlign(HAlign_Center)
		.VAlign(VAlign_Center)
		[
			SNew(SBox)
			.WidthOverride(820.f)
			.MaxDesiredHeight(610.f)
			.Visibility(this, &SCartelHudWidget::GetTurfWarsVisibility)
			[
				SNew(SBorder)
				.BorderImage(HudPanelBrush.Get())
				.Padding(FMargin(18.f))
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
						[
							SNew(SVerticalBox)
							+ SVerticalBox::Slot().AutoHeight()
							[
								SNew(STextBlock)
								.Text(FText::FromString(TEXT("TURF WARS & TAKEOVER PLOTS")))
								.Font(FontTitle)
								.ColorAndOpacity(FLinearColor(0.98f, 0.42f, 0.34f, 1.f))
							]
							+ SVerticalBox::Slot().AutoHeight()
							[
								SNew(STextBlock)
								.Text(this, &SCartelHudWidget::GetTurfWarsHeaderText)
								.Font(FontTiny)
								.ColorAndOpacity(FLinearColor(0.84f, 0.88f, 0.94f, 1.f))
							]
						]
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[
							MakePhoneBtn(TEXT("+ Spawn Rival Wave"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->SpawnRivalWavePlot(false); return FReply::Handled(); }), FLinearColor(0.56f, 0.18f, 0.18f, 1.f), 8.f)
						]
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
						[
							MakePhoneBtn(TEXT("Close"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->CloseAllDrawers(); return FReply::Handled(); }), FLinearColor(0.24f, 0.28f, 0.36f, 1.f), 8.f)
						]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
					[
						SNew(STextBlock)
						.Text(FText::FromString(TEXT("Defeating or bribing a rival plot transfers ownership, daily income, recruit cap, AND surviving enemy recruits straight into your roster!")))
						.Font(FontTiny)
						.AutoWrapText(true)
						.ColorAndOpacity(FLinearColor(0.96f, 0.84f, 0.44f, 1.f))
					]
					+ SVerticalBox::Slot().FillHeight(1.f)
					[
						SNew(SScrollBox)
						+ SScrollBox::Slot()
						[
							SAssignNew(TakeoverPlotsBox, SVerticalBox)
						]
					]
				]
			]
		]

		// =====================================================================
		// PROPERTIES / FRONTS & FAST TRAVEL Drawer
		// =====================================================================
		+ SOverlay::Slot()
		.HAlign(HAlign_Center)
		.VAlign(VAlign_Center)
		[
			SNew(SBox)
			.WidthOverride(640.f)
			.Visibility(this, &SCartelHudWidget::GetPropertiesVisibility)
			[
				SNew(SBorder)
				.BorderImage(HudPanelBrush.Get())
				.Padding(FMargin(18.f))
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("PROPERTIES, FRONTS & FAST TRAVEL")))
							.Font(FontTitle)
							.ColorAndOpacity(FLinearColor(0.45f, 0.80f, 1.0f, 1.f))
						]
						+ SHorizontalBox::Slot().AutoWidth()
						[
							MakePhoneBtn(TEXT("Close"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->CloseAllDrawers(); return FReply::Handled(); }), FLinearColor(0.24f, 0.28f, 0.36f, 1.f), 8.f)
						]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
					[
						SNew(SBox).MaxDesiredHeight(380.f)
						[
							SNew(SScrollBox)
							+ SScrollBox::Slot().Padding(FMargin(0.f, 0.f, 0.f, 10.f))
							[
								SNew(SBorder)
								.BorderImage(HudSubCardBrush.Get())
								.Padding(FMargin(12.f))
								[
									SNew(STextBlock)
									.Text(this, &SCartelHudWidget::GetPropertiesText)
									.Font(FontSmall)
									.AutoWrapText(true)
									.ColorAndOpacity(FLinearColor(0.92f, 0.95f, 0.98f, 1.f))
								]
							]
							+ SScrollBox::Slot().Padding(FMargin(0.f, 0.f, 0.f, 4.f))
							[
								SNew(STextBlock).Text(FText::FromString(TEXT("QUICK-BUY PROPERTIES, HOMES, VEHICLES & WEAPONS"))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.45f, 0.92f, 0.62f, 1.f))
							]
							+ SScrollBox::Slot()
							[
								SAssignNew(QuickBuyBox, SVerticalBox)
							]
						]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
					[
						SNew(STextBlock).Text(FText::FromString(TEXT("FAST TRAVEL SIGNPOSTS"))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.98f, 0.82f, 0.28f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 10.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakePhoneBtn(TEXT("Main City"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->FastTravelToZone(TEXT("MainCity")); return FReply::Handled(); }), FLinearColor(0.16f, 0.36f, 0.56f, 1.f), 8.f) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakePhoneBtn(TEXT("Warehouses"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->FastTravelToZone(TEXT("Warehouses")); return FReply::Handled(); }), FLinearColor(0.16f, 0.36f, 0.56f, 1.f), 8.f) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakePhoneBtn(TEXT("Mansion"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->FastTravelToZone(TEXT("Mansion")); return FReply::Handled(); }), FLinearColor(0.46f, 0.34f, 0.14f, 1.f), 8.f) ]
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[ MakePhoneBtn(TEXT("Airport"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->FastTravelToZone(TEXT("Airport")); return FReply::Handled(); }), FLinearColor(0.18f, 0.44f, 0.34f, 1.f), 8.f) ]
					]
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakePhoneBtn(TEXT("Manage Recruits"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleRecruits(); return FReply::Handled(); }), FLinearColor(0.14f, 0.42f, 0.30f, 1.f), 8.f) ]
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[ MakePhoneBtn(TEXT("Open Turf Wars"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->ToggleTurfWars(); return FReply::Handled(); }), FLinearColor(0.56f, 0.18f, 0.18f, 1.f), 8.f) ]
					]
				]
			]
		]

		// =====================================================================
		// ROUTES / DEMAND SPIKES, ERRANDS & SMUGGLING Drawer
		// =====================================================================
		+ SOverlay::Slot()
		.HAlign(HAlign_Center)
		.VAlign(VAlign_Center)
		[
			SNew(SBox)
			.WidthOverride(640.f)
			.Visibility(this, &SCartelHudWidget::GetRoutesVisibility)
			[
				SNew(SBorder)
				.BorderImage(HudPanelBrush.Get())
				.Padding(FMargin(18.f))
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[
							SNew(STextBlock)
							.Text(FText::FromString(TEXT("ROUTES, MARKET DEMAND & OPERATIONS")))
							.Font(FontTitle)
							.ColorAndOpacity(FLinearColor(0.98f, 0.80f, 0.26f, 1.f))
						]
						+ SHorizontalBox::Slot().AutoWidth()
						[
							MakePhoneBtn(TEXT("Close"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->CloseAllDrawers(); return FReply::Handled(); }), FLinearColor(0.24f, 0.28f, 0.36f, 1.f), 8.f)
						]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
					[
						SNew(STextBlock).Text(FText::FromString(TEXT("INTERACTIVE 4-DISTRICT HEAT MAP (CLICK TRAVEL)"))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.45f, 0.86f, 1.0f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 10.f))
					[
						SAssignNew(WorldMapGridBox, SVerticalBox)
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 10.f))
					[
						SNew(SBox).MaxDesiredHeight(120.f)
						[
							SNew(SScrollBox)
							+ SScrollBox::Slot()
							[
								SNew(SBorder)
								.BorderImage(HudSubCardBrush.Get())
								.Padding(FMargin(10.f))
								[
									SNew(STextBlock)
									.Text(this, &SCartelHudWidget::GetRoutesText)
									.Font(FontSmall)
									.AutoWrapText(true)
									.ColorAndOpacity(FLinearColor(0.92f, 0.95f, 0.98f, 1.f))
								]
							]
						]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
					[
						SNew(STextBlock).Text(FText::FromString(TEXT("LOW-HEAT STREET ERRANDS (CLEAN CASH START)"))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.45f, 0.92f, 0.62f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 10.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakePhoneBtn(TEXT("Lookout ($85)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->RunStreetErrand(TEXT("Lookout")); return FReply::Handled(); }), FLinearColor(0.14f, 0.38f, 0.28f, 1.f), 8.f) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakePhoneBtn(TEXT("Courier ($120)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->RunStreetErrand(TEXT("Courier")); return FReply::Handled(); }), FLinearColor(0.16f, 0.34f, 0.56f, 1.f), 8.f) ]
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[ MakePhoneBtn(TEXT("Repair ($160)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->RunStreetErrand(TEXT("Repair")); return FReply::Handled(); }), FLinearColor(0.44f, 0.32f, 0.14f, 1.f), 8.f) ]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
					[
						SNew(STextBlock).Text(FText::FromString(TEXT("AIRFIELD SMUGGLING & POLICE CONTACT"))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.98f, 0.82f, 0.28f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakePhoneBtn(TEXT("Hangar ($45k)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BuyAirportAsset(TEXT("Hangar")); return FReply::Handled(); }), FLinearColor(0.20f, 0.34f, 0.54f, 1.f), 8.f) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakePhoneBtn(TEXT("Plane ($25k)"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BuyAirportAsset(TEXT("Plane")); return FReply::Handled(); }), FLinearColor(0.20f, 0.34f, 0.54f, 1.f), 8.f) ]
						+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[ MakePhoneBtn(TEXT("Fly Smuggle"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->RunOverseasSmuggling(); return FReply::Handled(); }), FLinearColor(0.16f, 0.46f, 0.32f, 1.f), 8.f) ]
						+ SHorizontalBox::Slot().FillWidth(1.f)
						[ MakePhoneBtn(TEXT("Bribe Cop"), FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BribeCorruptCop(); return FReply::Handled(); }), FLinearColor(0.56f, 0.20f, 0.20f, 1.f), 8.f) ]
					]
				]
			]
		]
	;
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
	if (Sub.IsValid() && Sub->GetUiRevision() != LastBuiltRevision)
	{
		RebuildDynamicPanels();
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

	if (MapObjectiveDot.IsValid())
	{
		FVector ObjPos = FVector::ZeroVector;
		FString ObjLabel;
		if (Sub->GetActiveObjectiveLocation(ObjPos, ObjLabel))
		{
			MapObjectiveDot->SetVisibility(EVisibility::HitTestInvisible);
			MapObjectiveDot->SetRenderTransform(FSlateRenderTransform(WorldToMap(ObjPos)));
			const float Pulse = 0.65f + 0.35f * static_cast<float>(FMath::Sin(FPlatformTime::Seconds() * 5.0));
			MapObjectiveDot->SetBorderBackgroundColor(FLinearColor(1.0f, 0.84f, 0.14f, Pulse));
		}
		else
		{
			MapObjectiveDot->SetVisibility(EVisibility::Collapsed);
		}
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

FText SCartelHudWidget::GetObjectiveCompassText() const
{
	return Sub.IsValid() ? FText::FromString(Sub->GetObjectiveCompassText()) : FText::GetEmpty();
}

FText SCartelHudWidget::GetCursorToggleText() const
{
	if (!Sub.IsValid()) return FText::FromString(TEXT("[Alt] Cursor"));
	return Sub->IsCursorUnlocked()
		? FText::FromString(TEXT("CURSOR ON [Alt]"))
		: FText::FromString(TEXT("[Alt] Cursor"));
}

FSlateColor SCartelHudWidget::GetCursorToggleColor() const
{
	if (!Sub.IsValid()) return FSlateColor(FLinearColor::White);
	return Sub->IsCursorUnlocked()
		? FSlateColor(FLinearColor(1.0f, 0.86f, 0.24f, 1.f))
		: FSlateColor(FLinearColor(0.82f, 0.90f, 1.0f, 1.f));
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

FText SCartelHudWidget::GetDirtyCashText() const
{
	return Sub.IsValid() ? FText::FromString(UCartelGameSubsystem::FormatMoney(Sub->GetState().CashDirty)) : FText::FromString(TEXT("$0"));
}

FText SCartelHudWidget::GetCleanCashText() const
{
	return Sub.IsValid() ? FText::FromString(UCartelGameSubsystem::FormatMoney(Sub->GetState().CashClean)) : FText::FromString(TEXT("$0"));
}

FText SCartelHudWidget::GetHudTopMetaText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const FCartelGameState& St = Sub->GetState();
	const int32 ZoneHeat = static_cast<int32>(FMath::RoundToInt(Sub->GetDistrictHeat(St.CurrentZoneName)));
	return FText::FromString(FString::Printf(TEXT("DAY %d  %s%s  •  %s (H:%d%%)"),
		St.Day,
		*Sub->FormatClock(),
		Sub->IsCurfewActive() ? TEXT(" [CURFEW]") : TEXT(""),
		*St.CurrentZoneName.ToUpper(),
		ZoneHeat));
}

FText SCartelHudWidget::GetHeatLevelLabelText() const
{
	if (!Sub.IsValid()) return FText::FromString(TEXT("HEAT 0%"));
	return FText::FromString(FString::Printf(TEXT("HEAT %d%%"), static_cast<int32>(FMath::RoundToInt(Sub->GetState().Heat))));
}

FSlateColor SCartelHudWidget::GetHeatSegmentColor(int32 SegmentIdx) const
{
	if (!Sub.IsValid()) return FSlateColor(FLinearColor(0.16f, 0.19f, 0.24f, 0.65f));
	const double Heat = FMath::Clamp(Sub->GetState().Heat, 0.0, 100.0);
	const int32 LitSegments = FMath::Clamp(FMath::CeilToInt(Heat / 12.5), 0, 8);
	if (SegmentIdx >= LitSegments) return FSlateColor(FLinearColor(0.14f, 0.17f, 0.22f, 0.72f));
	if (SegmentIdx >= 6) return FSlateColor(FLinearColor(0.98f, 0.20f, 0.18f, 1.0f));
	if (SegmentIdx >= 4) return FSlateColor(FLinearColor(0.98f, 0.48f, 0.12f, 1.0f));
	if (SegmentIdx >= 2) return FSlateColor(FLinearColor(0.98f, 0.76f, 0.18f, 1.0f));
	return FSlateColor(FLinearColor(0.32f, 0.90f, 0.48f, 1.0f));
}

EVisibility SCartelHudWidget::GetRecruitsVisibility() const
{
	return (Sub.IsValid() && Sub->IsRecruitsOpen()) ? EVisibility::Visible : EVisibility::Collapsed;
}

EVisibility SCartelHudWidget::GetTurfWarsVisibility() const
{
	return (Sub.IsValid() && Sub->IsTurfWarsOpen()) ? EVisibility::Visible : EVisibility::Collapsed;
}

EVisibility SCartelHudWidget::GetPropertiesVisibility() const
{
	return (Sub.IsValid() && Sub->IsPropertiesOpen()) ? EVisibility::Visible : EVisibility::Collapsed;
}

EVisibility SCartelHudWidget::GetRoutesVisibility() const
{
	return (Sub.IsValid() && Sub->IsRoutesOpen()) ? EVisibility::Visible : EVisibility::Collapsed;
}

EVisibility SCartelHudWidget::GetHudOverlayChipsVisibility() const
{
	return (Sub.IsValid() && !Sub->IsAnyDrawerOpen()) ? EVisibility::SelfHitTestInvisible : EVisibility::Collapsed;
}

EVisibility SCartelHudWidget::GetMoreRecruitsVisibility() const
{
	if (!Sub.IsValid() || Sub->IsAnyDrawerOpen()) return EVisibility::Collapsed;
	return (Sub->GetState().RecruitedCrew.Num() > 3) ? EVisibility::Visible : EVisibility::Collapsed;
}

FText SCartelHudWidget::GetMoreRecruitsBadgeText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const int32 Extra = FMath::Max(0, Sub->GetState().RecruitedCrew.Num() - 3);
	return FText::FromString(FString::Printf(TEXT("+%d MORE\nCREW"), Extra));
}

FText SCartelHudWidget::GetRecruitsHeaderText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const FCartelGameState& St = Sub->GetState();
	return FText::FromString(FString::Printf(
		TEXT("Crew: %d / %d  •  Bodyguard Power: +%d  •  Exec Wash Bonus: +%s/night  •  Broker Mult: %.2fx  •  Rep: %d  •  Charisma: %d"),
		St.RecruitedCrew.Num(),
		Sub->GetMaxRecruitCapacity(),
		Sub->GetTotalBodyguardPower(),
		*UCartelGameSubsystem::FormatMoney(Sub->GetTotalExecWashBonus()),
		Sub->GetTotalBrokerDealMultiplier(),
		St.Reputation,
		St.CharismaStat));
}

FText SCartelHudWidget::GetTurfWarsHeaderText() const
{
	if (!Sub.IsValid()) return FText::GetEmpty();
	const FCartelGameState& St = Sub->GetState();
	return FText::FromString(FString::Printf(
		TEXT("Owned: %d  •  Rival Plots: %d  •  Wave #%d  •  Captured: %d plots / %d recruits  •  Bosses: %d  •  Quests: %d  •  Plot Income: +%s/day"),
		Sub->GetOwnedPlotCount(),
		Sub->GetRivalPlotCount(),
		St.RivalWaveNumber,
		St.PlotsTakenOverCount,
		St.RecruitsCapturedCount,
		St.BossesDefeatedCount,
		St.LoyaltyQuestsCompleted,
		*UCartelGameSubsystem::FormatMoney(Sub->GetTotalPlotIncomePerDay())));
}

FText SCartelHudWidget::GetPropertiesText() const
{
	return Sub.IsValid() ? FText::FromString(Sub->GetPropertiesSummaryText()) : FText::GetEmpty();
}

FText SCartelHudWidget::GetRoutesText() const
{
	return Sub.IsValid() ? FText::FromString(Sub->GetRoutesSummaryText()) : FText::GetEmpty();
}

FText SCartelHudWidget::GetRecruitsBadgeText() const
{
	return Sub.IsValid() ? FText::AsNumber(Sub->GetState().RecruitedCrew.Num()) : FText::FromString(TEXT("0"));
}

FText SCartelHudWidget::GetTurfBadgeText() const
{
	return Sub.IsValid() ? FText::AsNumber(Sub->GetRivalPlotCount()) : FText::FromString(TEXT("0"));
}

void SCartelHudWidget::RebuildDynamicPanels()
{
	if (!Sub.IsValid()) return;
	LastBuiltRevision = Sub->GetUiRevision();

	const FSlateFontInfo FontBold = FCoreStyle::GetDefaultFontStyle("Bold", 10);
	const FSlateFontInfo FontTiny = FCoreStyle::GetDefaultFontStyle("Regular", 9);
	const FSlateFontInfo FontMicro = FCoreStyle::GetDefaultFontStyle("Bold", 8);

	auto WealthColor = [](ECartelWealthTier Tier) -> FLinearColor {
		switch (Tier)
		{
		case ECartelWealthTier::Destitute: return FLinearColor(0.42f, 0.44f, 0.48f, 1.f);
		case ECartelWealthTier::Poor: return FLinearColor(0.55f, 0.42f, 0.30f, 1.f);
		case ECartelWealthTier::WorkingClass: return FLinearColor(0.24f, 0.56f, 0.72f, 1.f);
		case ECartelWealthTier::MiddleClass: return FLinearColor(0.24f, 0.68f, 0.44f, 1.f);
		case ECartelWealthTier::Wealthy: return FLinearColor(0.88f, 0.66f, 0.16f, 1.f);
		case ECartelWealthTier::Elite: return FLinearColor(0.76f, 0.34f, 0.92f, 1.f);
		case ECartelWealthTier::Tycoon: return FLinearColor(0.98f, 0.80f, 0.22f, 1.f);
		default: return FLinearColor(0.4f, 0.4f, 0.4f, 1.f);
		}
	};

	auto RoleShort = [](ECartelRecruitRole Role) -> FString {
		switch (Role)
		{
		case ECartelRecruitRole::Lookout: return TEXT("LK");
		case ECartelRecruitRole::StreetRunner: return TEXT("RN");
		case ECartelRecruitRole::WarehousePacker: return TEXT("PK");
		case ECartelRecruitRole::Bodyguard: return TEXT("BG");
		case ECartelRecruitRole::PlotGuard: return TEXT("PG");
		case ECartelRecruitRole::BusinessExec: return TEXT("EX");
		case ECartelRecruitRole::SyndicateBroker: return TEXT("BR");
		default: return TEXT("--");
		}
	};

	auto Initials = [](const FString& Name) -> FString {
		if (Name.Len() >= 2) return Name.Left(2).ToUpper();
		return Name.ToUpper();
	};

	auto MakeMiniBar = [&](const FString& Label, int32 Val, const FLinearColor& Fill) {
		const float Pct = FMath::Clamp(static_cast<float>(Val) / 100.f, 0.04f, 1.f);
		return SNew(SHorizontalBox)
			+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 3.f, 0.f))
			[
				SNew(SBox).WidthOverride(22.f)
				[
					SNew(STextBlock).Text(FText::FromString(Label)).Font(FontMicro).ColorAndOpacity(FLinearColor(0.72f, 0.78f, 0.86f, 1.f))
				]
			]
			+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
			[
				SNew(SBox).HeightOverride(5.f)
				[
					SNew(SBorder)
					.BorderImage(HudBarWhiteBrush.Get())
					.BorderBackgroundColor(FLinearColor(0.14f, 0.17f, 0.22f, 0.9f))
					.Padding(0.f)
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(Pct)
						[
							SNew(SBorder).BorderImage(HudBarWhiteBrush.Get()).BorderBackgroundColor(Fill)
						]
						+ SHorizontalBox::Slot().FillWidth(1.f - Pct)
						[
							SNew(SBox)
						]
					]
				]
			];
	};

	auto MakeActionBtn = [&](const FString& Label, FOnClicked OnClick, const FLinearColor& Tint) {
		return SNew(SButton)
			.ButtonColorAndOpacity(Tint)
			.OnClicked(OnClick)
			.ContentPadding(FMargin(8.f, 4.f))
			[
				SNew(STextBlock)
				.Text(FText::FromString(Label))
				.Font(FontMicro)
				.ColorAndOpacity(FLinearColor::White)
			];
	};

	// 1) Bottom-Left Proximity Recruit Cards (strictly capped at 3 cards!)
	if (ProximityRecruitsBox.IsValid())
	{
		ProximityRecruitsBox->ClearChildren();
		UWorld* World = Sub->GetGameInstance() ? Sub->GetGameInstance()->GetWorld() : nullptr;
		const TArray<FCartelCitizenProfile> Prox = Sub->GetProximityRecruits(World, 3);
		for (const FCartelCitizenProfile& C : Prox)
		{
			const FLinearColor WCol = WealthColor(C.WealthTier);
			const FLinearColor LoyCol = (C.Loyalty < 50) ? FLinearColor(0.96f, 0.26f, 0.22f, 1.f) : (C.Loyalty < 75 ? FLinearColor(0.98f, 0.72f, 0.18f, 1.f) : FLinearColor(0.32f, 0.90f, 0.54f, 1.f));
			ProximityRecruitsBox->AddSlot().AutoWidth().Padding(FMargin(0.f, 0.f, 8.f, 0.f))
			[
				SNew(SBox).WidthOverride(172.f)
				[
					SNew(SBorder)
					.BorderImage(HudCardBrush.Get())
					.Padding(FMargin(8.f, 7.f))
					[
						SNew(SHorizontalBox)
						// Portrait initial tile + level
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 8.f, 0.f))
						[
							SNew(SBox).WidthOverride(42.f).HeightOverride(48.f)
							[
								SNew(SBorder)
								.BorderImage(HudAvatarWhiteBrush.Get())
								.BorderBackgroundColor(WCol)
								.Padding(FMargin(2.f))
								[
									SNew(SVerticalBox)
									+ SVerticalBox::Slot().FillHeight(1.f).HAlign(HAlign_Center).VAlign(VAlign_Center)
									[
										SNew(STextBlock).Text(FText::FromString(Initials(C.Name))).Font(FontBold).ColorAndOpacity(FLinearColor::White)
									]
									+ SVerticalBox::Slot().AutoHeight().HAlign(HAlign_Center)
									[
										SNew(STextBlock).Text(FText::FromString(FString::Printf(TEXT("Lv%d %s"), C.Level, *RoleShort(C.AssignedRole)))).Font(FontMicro).ColorAndOpacity(FLinearColor(0.98f, 0.96f, 0.88f, 1.f))
									]
								]
							]
						]
						// Name + 4 mini bars
						+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
						[
							SNew(SVerticalBox)
							+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 2.f))
							[
								SNew(STextBlock)
								.Text(FText::FromString(C.bBusted ? (C.Name + TEXT(" [BUST]")) : C.Name))
								.Font(FontMicro)
								.ColorAndOpacity(C.bBusted ? FLinearColor(1.f, 0.35f, 0.35f, 1.f) : FLinearColor::White)
							]
							+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 1.f)) [ MakeMiniBar(TEXT("MSC"), C.Muscle, FLinearColor(0.94f, 0.30f, 0.28f, 1.f)) ]
							+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 1.f)) [ MakeMiniBar(TEXT("STL"), C.Stealth, FLinearColor(0.32f, 0.68f, 0.98f, 1.f)) ]
							+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 1.f)) [ MakeMiniBar(TEXT("CHR"), C.Charisma, FLinearColor(0.98f, 0.78f, 0.22f, 1.f)) ]
							+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 1.f)) [ MakeMiniBar(TEXT("LOY"), C.Loyalty, LoyCol) ]
						]
					]
				]
			];
		}
	}

	// 2) Recruits Roster Box (ALL hired recruits inside Recruits Drawer)
	if (RecruitsRosterBox.IsValid())
	{
		RecruitsRosterBox->ClearChildren();
		const TArray<FCartelCitizenProfile>& Crew = Sub->GetState().RecruitedCrew;
		if (Crew.Num() == 0)
		{
			RecruitsRosterBox->AddSlot().AutoHeight().Padding(FMargin(0.f, 4.f))
			[
				SNew(SBorder).BorderImage(HudSubCardBrush.Get()).Padding(FMargin(10.f))
				[
					SNew(STextBlock)
					.Text(FText::FromString(TEXT("No recruits hired yet. Hire locals below or take over rival plots to capture surviving enemy recruits!")))
					.Font(FontTiny)
					.ColorAndOpacity(FLinearColor(0.75f, 0.82f, 0.90f, 1.f))
				]
			];
		}
		else
		{
			for (const FCartelCitizenProfile& C : Crew)
			{
				const FString Cid = C.CitizenId;
				const FLinearColor WCol = WealthColor(C.WealthTier);
				RecruitsRosterBox->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
				[
					SNew(SBorder).BorderImage(HudSubCardBrush.Get()).Padding(FMargin(10.f, 8.f))
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 10.f, 0.f))
						[
							SNew(SBox).WidthOverride(38.f).HeightOverride(38.f)
							[
								SNew(SBorder).BorderImage(HudAvatarWhiteBrush.Get()).BorderBackgroundColor(WCol).HAlign(HAlign_Center).VAlign(VAlign_Center)
								[
									SNew(STextBlock).Text(FText::FromString(Initials(C.Name))).Font(FontBold).ColorAndOpacity(FLinearColor::White)
								]
							]
						]
						+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
						[
							SNew(SVerticalBox)
							+ SVerticalBox::Slot().AutoHeight()
							[
								SNew(STextBlock)
								.Text(FText::FromString(FString::Printf(
									TEXT("%s  •  Lv%d %s (%s)%s%s  •  Role: %s  •  HP %d/%d  •  LOY %d%%"),
									*C.Name, C.Level, *C.JobTitle, *UCartelGameSubsystem::GetWealthTierLabel(C.WealthTier),
									C.bCapturedFromRival ? TEXT(" [CAPTURED]") : TEXT(""),
									C.bLoyaltyQuestActive ? TEXT(" [TRUST QUEST]") : TEXT(""),
									*UCartelGameSubsystem::GetRecruitRoleLabel(C.AssignedRole),
									C.Hp, C.MaxHp, C.Loyalty)))
								.Font(FontBold)
								.ColorAndOpacity(C.bLoyaltyQuestActive ? FLinearColor(1.f, 0.72f, 0.24f, 1.f) : (C.Loyalty < 50 ? FLinearColor(1.f, 0.52f, 0.36f, 1.f) : FLinearColor::White))
							]
							+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 2.f, 0.f, 0.f))
							[
								SNew(STextBlock)
								.Text(FText::FromString(FString::Printf(
									TEXT("MSC %d  |  STL %d  |  CHR %d  |  PROT %d  |  WPN %d (T%d)  |  LOG %d  |  FIN %d  |  STR %d  |  From: %s"),
									C.Muscle, C.Stealth, C.Charisma, C.Protection, C.Weapons, C.WeaponTier,
									C.LogisticsSkill, C.FinanceSkill, C.StreetSkill, *C.SourceFaction)))
								.Font(FontTiny)
								.ColorAndOpacity(FLinearColor(0.76f, 0.85f, 0.94f, 1.f))
							]
						]
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(6.f, 0.f, 3.f, 0.f))
						[ MakeActionBtn(TEXT("Role"), FOnClicked::CreateLambda([this, Cid]() { if (Sub.IsValid()) Sub->CycleRecruitRole(Cid); return FReply::Handled(); }), FLinearColor(0.18f, 0.38f, 0.62f, 1.f)) ]
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 3.f, 0.f))
						[
							SNew(SBox)
							.Visibility(C.bLoyaltyQuestActive ? EVisibility::Visible : EVisibility::Collapsed)
							[
								MakeActionBtn(TEXT("Trust Quest"), FOnClicked::CreateLambda([this, Cid]() { if (Sub.IsValid()) Sub->CompleteLoyaltyMission(Cid); return FReply::Handled(); }), FLinearColor(0.72f, 0.44f, 0.12f, 1.f))
							]
						]
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 3.f, 0.f))
						[ MakeActionBtn(TEXT("+$150 Loy"), FOnClicked::CreateLambda([this, Cid]() { if (Sub.IsValid()) Sub->BoostRecruitLoyalty(Cid); return FReply::Handled(); }), FLinearColor(0.56f, 0.42f, 0.14f, 1.f)) ]
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 3.f, 0.f))
						[ MakeActionBtn(TEXT("Heal"), FOnClicked::CreateLambda([this, Cid]() { if (Sub.IsValid()) Sub->HealRecruitById(Cid); return FReply::Handled(); }), FLinearColor(0.14f, 0.44f, 0.30f, 1.f)) ]
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
						[ MakeActionBtn(TEXT("Fire"), FOnClicked::CreateLambda([this, Cid]() { if (Sub.IsValid()) Sub->FireRecruitById(Cid); return FReply::Handled(); }), FLinearColor(0.54f, 0.18f, 0.18f, 1.f)) ]
					]
				];
			}
		}
	}

	// 3) Available Citizens Market Box (Wealth Tiers, Rob Ranges, Hiring Requirements, Job Gating)
	if (CitizensMarketBox.IsValid())
	{
		CitizensMarketBox->ClearChildren();
		for (const FCartelCitizenProfile& C : Sub->GetState().AvailableCitizens)
		{
			const FString Cid = C.CitizenId;
			FString Reason;
			const bool bCanHire = Sub->CanHireCitizen(C, Reason);
			const bool bExecOnly = (C.WealthTier >= ECartelWealthTier::Wealthy);
			const FLinearColor WCol = WealthColor(C.WealthTier);
			CitizensMarketBox->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
			[
				SNew(SBorder).BorderImage(HudSubCardBrush.Get()).Padding(FMargin(10.f, 8.f))
				[
					SNew(SHorizontalBox)
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 10.f, 0.f))
					[
						SNew(SBox).WidthOverride(38.f).HeightOverride(38.f)
						[
							SNew(SBorder).BorderImage(HudAvatarWhiteBrush.Get()).BorderBackgroundColor(WCol).HAlign(HAlign_Center).VAlign(VAlign_Center)
							[
								SNew(STextBlock).Text(FText::FromString(Initials(C.Name))).Font(FontBold).ColorAndOpacity(FLinearColor::White)
							]
						]
					]
					+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
					[
						SNew(SVerticalBox)
						+ SVerticalBox::Slot().AutoHeight()
						[
							SNew(STextBlock)
							.Text(FText::FromString(FString::Printf(
								TEXT("%s  •  Lv%d %s  [%s]  •  Rob: $%d-$%d Clean%s"),
								*C.Name, C.Level, *C.JobTitle, *UCartelGameSubsystem::GetWealthTierLabel(C.WealthTier),
								C.MinRobCash, C.MaxRobCash,
								bExecOnly ? TEXT("  •  EXEC/BROKER/GUARD ONLY") : TEXT(""))))
							.Font(FontBold)
							.ColorAndOpacity(bExecOnly ? FLinearColor(0.99f, 0.84f, 0.34f, 1.f) : FLinearColor::White)
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 2.f, 0.f, 0.f))
						[
							SNew(STextBlock)
							.Text(FText::FromString(FString::Printf(
								TEXT("MSC %d | STL %d | CHR %d | PROT %d | WPN %d (T%d) | LOG %d | FIN %d | STR %d  •  %s"),
								C.Muscle, C.Stealth, C.Charisma, C.Protection, C.Weapons, C.WeaponTier,
								C.LogisticsSkill, C.FinanceSkill, C.StreetSkill,
								bCanHire ? TEXT("READY TO HIRE") : *Reason)))
							.Font(FontTiny)
							.ColorAndOpacity(bCanHire ? FLinearColor(0.45f, 0.94f, 0.64f, 1.f) : FLinearColor(0.96f, 0.72f, 0.32f, 1.f))
						]
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(8.f, 0.f, 0.f, 0.f))
					[
						MakeActionBtn(
							FString::Printf(TEXT("Hire (%s)"), *UCartelGameSubsystem::FormatMoney(C.HireFeeClean)),
							FOnClicked::CreateLambda([this, Cid]() { if (Sub.IsValid()) Sub->HireCitizenById(Cid); return FReply::Handled(); }),
							bCanHire ? FLinearColor(0.16f, 0.48f, 0.30f, 1.f) : FLinearColor(0.28f, 0.28f, 0.32f, 1.f))
					]
				]
			];
		}
	}

	// 4) Takeover Plots Box (Endless Rival Waves + Surviving Defender Transfer)
	if (TakeoverPlotsBox.IsValid())
	{
		TakeoverPlotsBox->ClearChildren();
		for (const FCartelTakeoverPlot& P : Sub->GetState().TakeoverPlots)
		{
			const FString Pid = P.PlotId;
			const bool bOwned = (P.OwnerFaction == TEXT("Player"));
			FString DefSummary;
			for (int32 i = 0; i < P.Defenders.Num(); ++i)
			{
				const FCartelCitizenProfile& D = P.Defenders[i];
				if (i > 0) DefSummary += TEXT(", ");
				DefSummary += FString::Printf(TEXT("%s (Lv%d %s)"), *D.Name, D.Level, *UCartelGameSubsystem::GetWealthTierLabel(D.WealthTier));
			}
			if (DefSummary.IsEmpty()) DefSummary = TEXT("None stationed");
			const FString BossBadge = P.bIsBossStronghold
				? FString::Printf(TEXT(" [BOSS: %s]"), P.BossLieutenantName.IsEmpty() ? TEXT("LIEUTENANT") : *P.BossLieutenantName)
				: FString();

			TakeoverPlotsBox->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 8.f))
			[
				SNew(SBorder).BorderImage(HudSubCardBrush.Get()).Padding(FMargin(12.f, 9.f))
				[
					SNew(SHorizontalBox)
					+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
					[
						SNew(SVerticalBox)
						+ SVerticalBox::Slot().AutoHeight()
						[
							SNew(STextBlock)
							.Text(FText::FromString(FString::Printf(
								TEXT("%s  [%s • %s • T%d]%s%s   —   Owner: %s"),
								*P.Name, *UCartelGameSubsystem::GetPlotKindLabel(P.Kind), *P.District, P.Tier,
								*BossBadge,
								P.bProceduralWave ? TEXT(" [WAVE]") : TEXT(""),
								*P.OwnerFaction.ToUpper())))
							.Font(FontBold)
							.ColorAndOpacity(bOwned ? FLinearColor(0.42f, 0.94f, 0.62f, 1.f) : (P.bIsBossStronghold ? FLinearColor(0.99f, 0.80f, 0.24f, 1.f) : FLinearColor(0.99f, 0.50f, 0.42f, 1.f)))
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 2.f, 0.f, 0.f))
						[
							SNew(STextBlock)
							.Text(FText::FromString(FString::Printf(
								TEXT("Income: +%s/day Dirty  •  Wash Bonus: +%s  •  Recruit Cap: +%d  •  Garrison: %d  •  Def Lv%d  •  Sec: %s  •  Guards: %d"),
								*UCartelGameSubsystem::FormatMoney(P.DailyDirtyIncome),
								*UCartelGameSubsystem::FormatMoney(P.DailyWashCapBonus),
								P.RecruitCapBonus,
								P.GarrisonPower,
								P.DefenseLevel,
								*UCartelGameSubsystem::GetSecurityUpgradeLabel(P.SecurityUpgradeLevel),
								Sub->GetPlotGuardCount(P.PlotId))))
							.Font(FontTiny)
							.ColorAndOpacity(FLinearColor(0.84f, 0.90f, 0.96f, 1.f))
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 2.f, 0.f, 0.f))
						[
							SNew(STextBlock)
							.Text(FText::FromString(FString::Printf(TEXT("Defenders (%d transfer on win): %s"), P.Defenders.Num(), *DefSummary)))
							.Font(FontMicro)
							.AutoWrapText(true)
							.ColorAndOpacity(FLinearColor(0.96f, 0.82f, 0.40f, 1.f))
						]
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(6.f, 0.f, 4.f, 0.f))
					[
						MakeActionBtn(
							TEXT("Travel"),
							FOnClicked::CreateLambda([this, District = P.District]() {
								if (Sub.IsValid())
								{
									const FString Zone = (District == TEXT("Warehouses") || District == TEXT("Docks") || District == TEXT("Industrial")) ? TEXT("Warehouses")
										: (District == TEXT("Mansion") || District == TEXT("Hillside")) ? TEXT("Mansion")
										: (District == TEXT("Airport") || District == TEXT("Airfield")) ? TEXT("Airport")
										: TEXT("MainCity");
									Sub->FastTravelToZone(Zone);
								}
								return FReply::Handled();
							}),
							FLinearColor(0.20f, 0.34f, 0.56f, 1.f))
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
					[
						SNew(SBox)
						.Visibility((bOwned && P.SecurityUpgradeLevel < 3) ? EVisibility::Visible : EVisibility::Collapsed)
						[
							MakeActionBtn(
								FString::Printf(TEXT("+Def (%s)"), *UCartelGameSubsystem::FormatMoney(Sub->GetPlotDefenseUpgradeCost(P.SecurityUpgradeLevel))),
								FOnClicked::CreateLambda([this, Pid]() { if (Sub.IsValid()) Sub->UpgradePlotDefense(Pid); return FReply::Handled(); }),
								FLinearColor(0.16f, 0.44f, 0.56f, 1.f))
						]
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
					[
						SNew(SBox)
						.Visibility(bOwned ? EVisibility::Collapsed : EVisibility::Visible)
						[
							MakeActionBtn(TEXT("Attack (War)"), FOnClicked::CreateLambda([this, Pid]() { if (Sub.IsValid()) Sub->AttackTakeoverPlot(Pid, false); return FReply::Handled(); }), FLinearColor(0.64f, 0.18f, 0.18f, 1.f))
						]
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
					[
						SNew(SBox)
						.Visibility(bOwned ? EVisibility::Collapsed : EVisibility::Visible)
						[
							MakeActionBtn(
								FString::Printf(TEXT("Bribe (%s)"), *UCartelGameSubsystem::FormatMoney(P.BribeCostDirty)),
								FOnClicked::CreateLambda([this, Pid]() { if (Sub.IsValid()) Sub->AttackTakeoverPlot(Pid, true); return FReply::Handled(); }),
								FLinearColor(0.58f, 0.42f, 0.12f, 1.f))
						]
					]
				]
			];
		}
	}

	// 5) Visual Clickable 4-District World Map (ROUTES / WORLD MAP Drawer)
	if (WorldMapGridBox.IsValid())
	{
		WorldMapGridBox->ClearChildren();
		const FCartelGameState& St = Sub->GetState();
		auto HeatBarColor = [](double H) -> FLinearColor {
			if (H >= 80.0) return FLinearColor(0.96f, 0.22f, 0.20f, 1.f);
			if (H >= 60.0) return FLinearColor(0.98f, 0.50f, 0.14f, 1.f);
			if (H >= 25.0) return FLinearColor(0.98f, 0.78f, 0.20f, 1.f);
			return FLinearColor(0.28f, 0.88f, 0.48f, 1.f);
		};
		auto MakeDistrictCard = [&](const FString& ZoneKey, const FString& Title, const FString& SubLine) {
			const double H = Sub->GetDistrictHeat(ZoneKey);
			const FLinearColor HCol = HeatBarColor(H);
			int32 Owned = 0, Rival = 0;
			bool bHasBoss = false;
			Sub->GetDistrictPlotCounts(ZoneKey, Owned, Rival, bHasBoss);
			const bool bHere = St.CurrentZoneName.Equals(ZoneKey, ESearchCase::IgnoreCase);
			const float Pct = FMath::Clamp(static_cast<float>(H / 100.0), 0.04f, 1.f);
			return SNew(SBorder)
				.BorderImage(HudSubCardBrush.Get())
				.BorderBackgroundColor(bHere ? FLinearColor(0.10f, 0.20f, 0.30f, 0.96f) : FLinearColor(0.06f, 0.08f, 0.12f, 0.96f))
				.Padding(FMargin(10.f, 8.f))
				[
					SNew(SVerticalBox)
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
						[
							SNew(STextBlock)
							.Text(FText::FromString(FString::Printf(TEXT("%s%s%s"),
								*Title,
								bHere ? TEXT(" [HERE]") : TEXT(""),
								bHasBoss ? TEXT(" [BOSS!]") : TEXT(""))))
							.Font(FontBold)
							.ColorAndOpacity(bHasBoss ? FLinearColor(0.99f, 0.80f, 0.24f, 1.f) : (bHere ? FLinearColor(0.42f, 0.88f, 1.0f, 1.f) : FLinearColor::White))
						]
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
						[
							MakeActionBtn(
								bHere ? TEXT("ACTIVE") : TEXT("TRAVEL"),
								FOnClicked::CreateLambda([this, ZoneKey]() { if (Sub.IsValid()) Sub->FastTravelToZone(ZoneKey); return FReply::Handled(); }),
								bHere ? FLinearColor(0.20f, 0.38f, 0.56f, 1.f) : FLinearColor(0.14f, 0.46f, 0.30f, 1.f))
						]
					]
					+ SVerticalBox::Slot().AutoHeight().Padding(FMargin(0.f, 2.f, 0.f, 4.f))
					[
						SNew(STextBlock)
						.Text(FText::FromString(FString::Printf(TEXT("%s  •  Plots: %d Owned / %d Rival"), *SubLine, Owned, Rival)))
						.Font(FontMicro)
						.ColorAndOpacity(FLinearColor(0.76f, 0.84f, 0.92f, 1.f))
					]
					+ SVerticalBox::Slot().AutoHeight()
					[
						SNew(SHorizontalBox)
						+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
						[
							SNew(STextBlock)
							.Text(FText::FromString(FString::Printf(TEXT("HEAT %d%%"), static_cast<int32>(FMath::RoundToInt(H)))))
							.Font(FontMicro)
							.ColorAndOpacity(HCol)
						]
						+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
						[
							SNew(SBox).HeightOverride(7.f)
							[
								SNew(SBorder)
								.BorderImage(HudBarWhiteBrush.Get())
								.BorderBackgroundColor(FLinearColor(0.14f, 0.17f, 0.22f, 0.9f))
								.Padding(0.f)
								[
									SNew(SHorizontalBox)
									+ SHorizontalBox::Slot().FillWidth(Pct)
									[ SNew(SBorder).BorderImage(HudBarWhiteBrush.Get()).BorderBackgroundColor(HCol) ]
									+ SHorizontalBox::Slot().FillWidth(1.f - Pct)
									[ SNew(SBox) ]
								]
							]
						]
					]
				];
		};

		WorldMapGridBox->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
		[
			SNew(SHorizontalBox)
			+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
			[ MakeDistrictCard(TEXT("MainCity"), TEXT("MAIN CITY"), TEXT("2-Ring Boulevard • Clock Tower")) ]
			+ SHorizontalBox::Slot().FillWidth(1.f)
			[ MakeDistrictCard(TEXT("Warehouses"), TEXT("WAREHOUSES"), TEXT("Industrial Docks • Cranes")) ]
		];
		WorldMapGridBox->AddSlot().AutoHeight()
		[
			SNew(SHorizontalBox)
			+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 6.f, 0.f))
			[ MakeDistrictCard(TEXT("Mansion"), TEXT("MANSION HILLS"), TEXT("Hillside Estate • Vault")) ]
			+ SHorizontalBox::Slot().FillWidth(1.f)
			[ MakeDistrictCard(TEXT("Airport"), TEXT("AIRFIELD"), TEXT("Runway • Smuggling Hangar")) ]
		];
	}

	// 6) Properties / Homes / Vehicles / Weapons Quick-Buy Box
	if (QuickBuyBox.IsValid())
	{
		QuickBuyBox->ClearChildren();
		const FCartelGameState& St = Sub->GetState();
		auto MakeFrontTile = [&](const FString& Key, const FString& Name, int32 Cost, bool bOwned) {
			return MakeActionBtn(
				bOwned ? FString::Printf(TEXT("%s [OWNED]"), *Name) : FString::Printf(TEXT("%s (%s)"), *Name, *UCartelGameSubsystem::FormatMoney(Cost)),
				FOnClicked::CreateLambda([this, Key]() { if (Sub.IsValid()) Sub->BuyCoreProperty(Key); return FReply::Handled(); }),
				bOwned ? FLinearColor(0.14f, 0.44f, 0.28f, 1.f) : (St.CashClean >= Cost ? FLinearColor(0.18f, 0.36f, 0.56f, 1.f) : FLinearColor(0.24f, 0.26f, 0.30f, 1.f)));
		};

		QuickBuyBox->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 6.f))
		[
			SNew(SHorizontalBox)
			+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
			[ MakeFrontTile(TEXT("Laundromat"), TEXT("Laundromat"), 5000, St.bOwnsLaundromat) ]
			+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
			[ MakeFrontTile(TEXT("GrowHouse"), TEXT("Grow House"), 12000, St.bOwnsGrowHouse) ]
			+ SHorizontalBox::Slot().FillWidth(1.f).Padding(FMargin(0.f, 0.f, 4.f, 0.f))
			[ MakeFrontTile(TEXT("Warehouse"), TEXT("Warehouse"), 28000, St.bOwnsWarehouse) ]
			+ SHorizontalBox::Slot().FillWidth(1.f)
			[ MakeFrontTile(TEXT("Mansion"), TEXT("Mansion"), 65000, St.bOwnsMansion) ]
		];

		auto MakeTierUpgradeCard = [&](const FString& Title, const FString& CurrentLabel, const FString& NextLabel, int32 Cost, bool bMaxed, FOnClicked OnBuy) {
			return SNew(SBorder)
				.BorderImage(HudSubCardBrush.Get())
				.Padding(FMargin(10.f, 6.f))
				[
					SNew(SHorizontalBox)
					+ SHorizontalBox::Slot().FillWidth(1.f).VAlign(VAlign_Center)
					[
						SNew(SVerticalBox)
						+ SVerticalBox::Slot().AutoHeight()
						[
							SNew(STextBlock).Text(FText::FromString(FString::Printf(TEXT("%s: %s"), *Title, *CurrentLabel))).Font(FontBold).ColorAndOpacity(FLinearColor::White)
						]
						+ SVerticalBox::Slot().AutoHeight()
						[
							SNew(STextBlock)
							.Text(FText::FromString(bMaxed ? TEXT("MAX TIER OWNED") : FString::Printf(TEXT("Next: %s (%s Clean)"), *NextLabel, *UCartelGameSubsystem::FormatMoney(Cost))))
							.Font(FontMicro)
							.ColorAndOpacity(bMaxed ? FLinearColor(0.45f, 0.94f, 0.62f, 1.f) : FLinearColor(0.98f, 0.82f, 0.30f, 1.f))
						]
					]
					+ SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
					[
						MakeActionBtn(
							bMaxed ? TEXT("MAXED") : FString::Printf(TEXT("Upgrade (%s)"), *UCartelGameSubsystem::FormatMoney(Cost)),
							OnBuy,
							bMaxed ? FLinearColor(0.16f, 0.42f, 0.28f, 1.f) : (St.CashClean >= Cost ? FLinearColor(0.56f, 0.40f, 0.12f, 1.f) : FLinearColor(0.24f, 0.26f, 0.30f, 1.f)))
					]
				];
		};

		const int32 HomeCost = Sub->GetNextHomeTierCost();
		const int32 VehCost = Sub->GetNextVehicleTierCost();
		const int32 WpnCost = Sub->GetNextWeaponTierCost();
		QuickBuyBox->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 4.f))
		[
			MakeTierUpgradeCard(
				TEXT("HOME"),
				UCartelGameSubsystem::GetHomeTierLabel(St.HomeTier),
				UCartelGameSubsystem::GetHomeTierLabel(FMath::Min(St.HomeTier + 1, 4)),
				HomeCost,
				St.HomeTier >= 4,
				FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BuyNextHomeTier(); return FReply::Handled(); }))
		];
		QuickBuyBox->AddSlot().AutoHeight().Padding(FMargin(0.f, 0.f, 0.f, 4.f))
		[
			MakeTierUpgradeCard(
				TEXT("VEHICLE"),
				UCartelGameSubsystem::GetVehicleTierLabel(St.VehicleTier),
				UCartelGameSubsystem::GetVehicleTierLabel(FMath::Min(St.VehicleTier + 1, 5)),
				VehCost,
				St.VehicleTier >= 5,
				FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BuyNextVehicleTier(); return FReply::Handled(); }))
		];
		QuickBuyBox->AddSlot().AutoHeight()
		[
			MakeTierUpgradeCard(
				TEXT("WEAPON"),
				FString::Printf(TEXT("%s (T%d)"), *UCartelGameSubsystem::GetWeaponTierLabel(St.WeaponTier), St.WeaponTier),
				FString::Printf(TEXT("%s (T%d)"), *UCartelGameSubsystem::GetWeaponTierLabel(FMath::Min(St.WeaponTier + 1, 5)), FMath::Min(St.WeaponTier + 1, 5)),
				WpnCost,
				St.WeaponTier >= 5,
				FOnClicked::CreateLambda([this]() { if (Sub.IsValid()) Sub->BuyNextWeaponTier(); return FReply::Handled(); }))
		];
	}
}

FReply SCartelHudWidget::OnQuitClicked()
{
	FPlatformMisc::RequestExit(false);
	return FReply::Handled();
}
