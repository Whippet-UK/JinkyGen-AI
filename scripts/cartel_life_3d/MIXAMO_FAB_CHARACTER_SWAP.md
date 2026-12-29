# Optional: Swapping CartelLife3D Characters to Realistic Mixamo / Fab Skeletal Meshes

`CartelLife3D` ships with fast, zero-manual-download procedural rounded silhouettes (`ACartelCharacter` and `ACartelNPC`) so the game compiles and runs immediately without accounts or downloads. Whenever you want photorealistic skinned characters later, follow these steps inside **Unreal Editor 5.9** (zero C++ changes required for NPCs/player preview!).

## Step 1 — Download a Free Rigged Character & Animations
- **Option A (Adobe Mixamo — free account):**
  1. Go to `https://www.mixamo.com`, pick a character, and click **Download** (`FBX Binary`, `T-pose`).
  2. Download `Idle`, `Walking`, `Running`, and `Waving` animations as `FBX Binary` (**Without Skin**).
- **Option B (Fab / Epic Marketplace — free account):**
  1. Inside UE 5.9, click **Window → Fab**, search for a free rigged humanoid character pack (or `Manny` / `Quinn` from the Third Person template), and click **Add to Project**.

## Step 2 — Import into UE 5.9
1. In the **Content Browser**, create `/Game/CartelLife/Characters/`.
2. Drag your character `.fbx` into that folder and click **Import All** (keep **Skeletal Mesh** and **Import Materials** enabled).
3. Drag the animation `.fbx` files into the same folder, select your imported **Skeleton**, and click **Import All**.

## Step 3 — Retarget Animations with UE 5.9's Built-In Tools (Optional)
1. Enable **IK Rig** and **IK Retargeter** in **Edit → Plugins** (restart Editor if prompted).
2. Right-click inside `/Game/CartelLife/Characters/` → **Animation → Retargeting → IK Rig** to create a rig for your character, then run **Auto-Retarget** from UE's built-in `RTG_Mannequin` if using Marketplace animations.

## Step 4 — Bind to `CartelLife3D`
1. Create a small Blueprint subclass of `ACartelCharacter` (`BP_CartelPlayer`) and `ACartelNPC` (`BP_CartelNpc`).
2. Assign your imported `SKM_` Skeletal Mesh and Animation Blueprint on the `Mesh` component (`Location Z = -88`, `Rotation Yaw = -90`), and hide the procedural `BodyPivot` component (`Visible = false`).
3. Set `DefaultPawnClass` in your GameMode Blueprint to `BP_CartelPlayer`, save, and click **Package .exe**.

## Step 5 — Optional Custom Audio Drop-Ins
`UCartelGameSubsystem::PlayCartelSfx()` automatically plays custom WAV/SoundCue assets if placed in `/Game/CartelLife/Audio/`:
- `S_deal` — buyer deal accepted
- `S_fail` — counter-offer rejected
- `S_wash` — dirty cash laundered
- `S_mix` — batch strain infused
- `S_hide` — entered/left dumpster hiding spot
- `S_victory` — Fortified Hillside Mansion purchased
