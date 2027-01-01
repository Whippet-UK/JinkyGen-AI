// Copyright JinkyGen AI. Auto-generated for CartelLife3D (Phase 1)
using UnrealBuildTool;

public class __CL_MODULE__ : ModuleRules
{
	public __CL_MODULE__(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;

		PublicDependencyModuleNames.AddRange(new string[]
		{
			"Core",
			"CoreUObject",
			"Engine",
			"InputCore",
			"AIModule",
			"NavigationSystem"
		});

		PrivateDependencyModuleNames.AddRange(new string[]
		{
			"Slate",
			"SlateCore",
			"Json",
			"JsonUtilities",
			"ApplicationCore",
			"AssetRegistry"
		});
	}
}
