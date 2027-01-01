export type JinkyDirectCreativeJob = 'image-generation' | 'render-studio-image' | 'gif-story-panel' | 'music-generation';
export type JinkyDirectJobMode = 'auto-orchestrate' | 'general-chat' | 'image-generation' | 'image-editing' | 'audio-generation' | 'music-generation' | 'gif-animation' | '3d-assets' | 'website-builder' | 'game-builder' | 'project-builder' | 'research';

/**
 * Return true when a prompt asks Jinky to build a standalone interactive app,
 * website, game, puzzle, or script that can run directly in Live App Preview.
 */
export function promptLooksLikeVibeCodeBuild(promptText: string): boolean {
  const clean = typeof promptText === 'string' ? promptText.trim() : '';
  if (!clean) return false;
  const asksForImageOr3dSubject = /\b(?:image|illustration|picture|artwork|photo|portrait|drawing|3d\s+model|glb|blender\s+render)\s+of\b/i.test(clean) &&
    !/\b(website|webpage|web\s*app|landing\s*page|portfolio|dashboard|html|css|javascript|typescript|react|python|code|script|component|ui|canvas|playable|interactive)\b/i.test(clean);
  if (asksForImageOr3dSubject) return false;
  const asksForMediaOnly = /\b(image|illustration|picture|artwork|photo|portrait|music|song|soundtrack|beat|dubstep|audio|voiceover|narration|gif|animation|3d\s+model|glb|blender\s+render)\b/i.test(clean) &&
    !/\b(website|webpage|web\s*app|landing\s*page|portfolio|dashboard|app|game|puzzle|jigsaw|calculator|timer|todo|to-do|kanban|tetris|snake|pong|breakout|platformer|html|css|javascript|typescript|react|python|code|script|component|ui|canvas)\b/i.test(clean);
  if (asksForMediaOnly) return false;
  const asksForExternal3dAsset = /\b(3d\s+model|glb|fbx|blender\s+render|unreal|ue\s*5)\b/i.test(clean) &&
    !/\b(html|css|javascript|js|typescript|ts|react|three\.?js|webgl|canvas|website|web\s*app)\b/i.test(clean);
  if (asksForExternal3dAsset) return false;
  return /\b(build|create|make|write|generate|code|develop|prototype|scaffold|design)\b[\s\S]{0,80}\b(app|application|web\s*app|website|webpage|site|landing\s*page|portfolio|dashboard|game|arcade|platformer|snake|tetris|pong|flappy|breakout|shooter|puzzle|jigsaw|crossword|sudoku|word\s*search|memory\s*(?:game|match)|matching\s*game|board\s*game|card\s*game|chess|checkers|minesweeper|2048|tic[- ]?tac[- ]?toe|maze|solitaire|hangman|wordle|quiz|trivia|flashcards?|simulation|visuali[sz]er|calculator|timer|pomodoro|clock|stopwatch|converter|todo|to-do|notes?|tracker|editor|tool|widget|form|navbar|modal|chart|component|page|clone|script|program|code|html|css|javascript|js|typescript|ts|react|python|flask|node|express|api|server|cli|canvas|svg|shader)\b/i.test(clean);
}

export interface JinkyDirectPuzzleOpenRequest {
  pieceCount: 12 | 24 | 48;
  url: string;
  autoSolve?: boolean;
}

/**
 * Match natural commands like "give me a 24 piece puzzle", "open a 12-24 puzzle",
 * or "open puzzle.html" so Jinky opens the built-in offline jigsaw page immediately
 * without asking clarifying questions or calling the local LLM.
 */
export function resolveDirectPuzzleOpenRequest(promptText: string): JinkyDirectPuzzleOpenRequest | null {
  const clean = typeof promptText === 'string' ? promptText.trim() : '';
  if (!clean || clean.length > 200) return null;

  const isNegated = /\b(?:don'?t|do not|never|stop|close|hide|not)\b[\s\S]{0,20}\b(?:open|show|give|load|pull\s*up|launch|puzzle)\b/i.test(clean);
  const isQuestion = /^(?:how|what|why|when|where|did you|have you|is there|are there)\b/i.test(clean)
    || /\b(?:how do i|how to|can you explain|could you explain)\b/i.test(clean);
  const asksForMediaOr3d = /\b(?:image|illustration|picture|artwork|photo|portrait|drawing|3d\s+model|glb|blender|unreal|comfyui|forge)\b/i.test(clean);
  const asksToCustomCode = /\b(?:html\s*[/,&]?\s*css|javascript|typescript|react|python|from\s+scratch|write\s+(?:the\s+)?code|custom\s+(?:\w+\s+)?puzzle)\b/i.test(clean);
  const namesExplicitBrowser = /\b(?:chrome|edge|firefox|browser)\b/i.test(clean);
  if (isNegated || isQuestion || asksForMediaOr3d || asksToCustomCode || namesExplicitBrowser) return null;

  // Reject pure solve requests (handled separately by promptRequestsPuzzleSolve).
  if (/^(?:(?:yes|yeah|yep|ok|okay|sure|please|go ahead)[,\s]+)*(?:can you |could you )?(?:solve|complete|finish)\b/i.test(clean)) return null;

  const directFileMatch = /\bpuzzle\.html(?:\?n=(\d{1,2}))?\b/i.test(clean)
    && /\b(?:open|show|load|launch|pull\s*up|bring\s*up|give|display|go\s+to|play)\b/i.test(clean);
  const naturalMatch = /\b(?:give\s+me|open|show(?:\s+me)?|load|pull\s*up|bring\s*up|launch|display|play|start)\b[\s\S]{0,36}\b(?:jigsaw(?:\s+puzzle)?|puzzle)\b/i.test(clean);
  if (!directFileMatch && !naturalMatch) return null;

  const countMatch = clean.match(/\b(12|24|48)(?:\s*(?:-\s*(?:12|24|48)|\/\s*(?:12|24|48)|[-\s]*pieces?|[-\s]*piece))?\b/i);
  const parsedCount = countMatch ? Number(countMatch[1]) : 24;
  const pieceCount: 12 | 24 | 48 = parsedCount === 12 || parsedCount === 24 || parsedCount === 48 ? parsedCount : 24;
  return { pieceCount, url: `/puzzle.html?n=${pieceCount}` };
}

/**
 * Match natural commands like "open puzzle.html in Chrome" or "open the puzzle in a browser"
 * when the user prefers staying inside Jinky's embedded browser preview so voice stays active.
 */
export function resolveInAppPuzzleOpenRequest(promptText: string): JinkyDirectPuzzleOpenRequest | null {
  const direct = resolveDirectPuzzleOpenRequest(promptText);
  if (direct) return direct;
  const clean = typeof promptText === 'string' ? promptText.trim() : '';
  if (!clean || clean.length > 200) return null;
  const isNegated = /\b(?:don'?t|do not|never|stop|close|hide)\b[\s\S]{0,20}\b(?:open|show|load|launch|puzzle)\b/i.test(clean);
  const isQuestion = /^(?:how|what|why|when|where|did you|have you|is there|are there)\b/i.test(clean)
    || /\b(?:how do i|how to|can you explain|could you explain)\b/i.test(clean);
  const asksToCustomCode = /\b(?:html\s*[/,&]?\s*css|javascript|typescript|react|python|from\s+scratch|write\s+(?:the\s+)?code|custom\s+(?:\w+\s+)?puzzle)\b/i.test(clean);
  if (isNegated || isQuestion || asksToCustomCode) return null;
  const opensPuzzle = /\b(?:open|show(?:\s+me)?|load|launch|pull\s*up|bring\s*up|play|start)\b[\s\S]{0,48}\b(?:puzzle\.html|jigsaw(?:\s+puzzle)?|puzzle)\b/i.test(clean);
  if (!opensPuzzle) return null;
  const countMatch = clean.match(/\b(12|24|48)(?:\s*(?:-\s*(?:12|24|48)|\/\s*(?:12|24|48)|[-\s]*pieces?|[-\s]*piece))?\b/i);
  const parsedCount = countMatch ? Number(countMatch[1]) : 24;
  const pieceCount: 12 | 24 | 48 = parsedCount === 12 || parsedCount === 24 || parsedCount === 48 ? parsedCount : 24;
  return { pieceCount, url: `/puzzle.html?n=${pieceCount}` };
}

/**
 * Match a follow-up request asking Jinky to solve the puzzle she just opened.
 * Allows phrases like "Stop asking questions and just solve the puzzle" and
 * common voice STT mishearings like "Self the puzzle" or "sold it" while still
 * rejecting direct negations like "don't solve it" or "stop solving it".
 */
export function promptRequestsPuzzleSolve(promptText: string): boolean {
  const clean = typeof promptText === 'string' ? promptText.trim() : '';
  if (!clean || clean.length > 180) return false;
  const isNegated = /\b(?:don'?t|do not|never)\b[\s\S]{0,20}\b(?:solve|self|solv|salve|sove|sold|complete|finish|put\s+together|assemble|do|touch)\b/i.test(clean)
    || /\bstop\s+(?:solving|completing|finishing|assembling|putting\s+together)\b/i.test(clean)
    || /\bnot\s+(?:now|yet|the\s+puzzle)\b/i.test(clean);
  if (isNegated) return false;
  if (/^(?:how|what|why|when|where)\b/i.test(clean)) return false;
  const explicitSolve = /\b(?:solve|complete|finish|put\s+together|assemble|do)\s+(?:it|this|that|(?:the\s+)?(?:jigsaw\s+)?puzzle)\b/i.test(clean)
    || /\b(?:self|solv|salve|sove|sold)\s+(?:it|this|that|(?:the|this|that)\s+(?:jigsaw\s+)?puzzle)\b/i.test(clean)
    || /\bauto[\s-]?solve(?:\s+(?:it|this|that|(?:the\s+)?(?:jigsaw\s+)?puzzle))?\b/i.test(clean)
    || /^(?:(?:yes|yeah|yep|ok|okay|sure|please|go ahead|now|just)[,\s]+)*(?:can you |could you )?(?:take\s+over\s+and\s+)?(?:solve|complete|finish)(?:\s+it|\s+this|\s+that|\s+the\s+puzzle|\s+puzzle)?[.?!]?$/i.test(clean);
  return explicitSolve;
}

/**
 * Return true when a puzzle solve request explicitly asks for desktop mouse/CUA control
 * instead of solving inside Live App Preview.
 */
export function promptRequestsDesktopPuzzleSolve(promptText: string): boolean {
  const clean = typeof promptText === 'string' ? promptText.trim() : '';
  if (!clean) return false;
  return /\b(?:computer\s+use|cua|mouse|cursor|desktop|browser\s+tab|chrome|edge|firefox|take\s+over)\b/i.test(clean);
}

/**
 * Match immediate hands-free stop commands so the user can always halt active
 * preview solving, CUA desktop sessions, or running actions by voice or text.
 */
export function promptRequestsStopAction(promptText: string): boolean {
  const clean = typeof promptText === 'string' ? promptText.trim() : '';
  if (!clean || clean.length > 80) return false;
  return /^(?:stop|stop\s+(?:it|that|now|solving|the\s+puzzle|action|actions|everything|cua|computer\s+use)|emergency\s+stop|abort|halt|cancel\s+(?:it|that|action|actions|solving|cua|session))[.?!]?$/i.test(clean);
}

/**
 * Allow only relative same-origin paths (starting with a single `/`) or http/https URLs
 * for the embedded browser preview iframe. Blocks `javascript:`, `data:`, and `//` redirects.
 */
export function validateSafePreviewUrl(rawUrl: string): string | null {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Match natural commands like "open my second brain", "show the 3D brain",
 * or "show my files in 3D" so Jinky opens the interactive 3D Second Brain viewer immediately.
 */
export function promptRequestsSecondBrain(promptText: string): boolean {
  const clean = typeof promptText === 'string' ? promptText.trim() : '';
  if (!clean || clean.length > 160) return false;
  if (/\b(?:don'?t|do not|never|close|hide|exit|leave|not)\b/i.test(clean)) return false;
  if (/^(?:how|what|why|when|where)\b/i.test(clean)) return false;
  return /\b(?:open|show(?:\s+me)?|launch|pull\s*up|bring\s*up|view|display)\b[\s\S]{0,36}\b(?:3d\s+)?(?:second\s+brain|brain\s+graph|knowledge\s+galaxy|brain|files?\s+in\s+3d)\b/i.test(clean);
}

/**
 * Match voice or text commands to close the 3D Second Brain overlay hands-free.
 */
export function promptRequestsCloseSecondBrain(promptText: string): boolean {
  const clean = typeof promptText === 'string' ? promptText.trim() : '';
  if (!clean || clean.length > 120) return false;
  if (/\b(?:don'?t|do not|never)\b/i.test(clean)) return false;
  return /\b(?:close|exit|hide|leave|dismiss)\b[\s\S]{0,24}\b(?:3d\s+)?(?:second\s+brain|brain\s+graph|knowledge\s+galaxy|brain)\b/i.test(clean)
    || /^(?:back\s+to\s+chat|close\s+it|exit\s+3d)[.?!]?$/i.test(clean);
}

/**
 * Resolve only narrow, unambiguous single-step generation requests whose operations have
 * registered executors, strict input validation, and one-use approval tickets.
 */
export function resolveDirectJinkyCreativeJob(jobMode: JinkyDirectJobMode, prompt: string): JinkyDirectCreativeJob | null {
  const clean = typeof prompt === 'string' ? prompt.trim() : '';
  if (!clean) return null;
  if (jobMode === 'image-generation') return 'image-generation';

  const isStatusOrQuery = /\b(status|health|models?|checkpoints?|samplers?|loras?|inventory|projects?|list|index|progress|available|ready)\b/i.test(clean);
  const isEditOrAnalysis = /\b(edit|inpaint|img2img|retouch|enhance|upscale|describe|analyse|analyze|identify|compare|remove|replace|change|switch)\b/i.test(clean);
  const isMultiStage = /\b(and then|after that|then use|turn (?:it|this) into|make .* into|combine|composite|storyboard|sequence|batch)\b/i.test(clean);

  // Explicit Music Generation (MusicGen Small) fast path — strictly limited to the
  // cached 1–30s instrumental contract; never routes ACE-Step, AudioCraft/Medium,
  // AudioGen/SFX, Demucs, vocals/lyrics, cover/extend/repaint, hybrid, or non-music tasks.
  if (jobMode === 'music-generation') {
    const isControlRequest = /\b(cancel|stop|abort|kill)\b/i.test(clean);
    if (clean.length > 3000 || isStatusOrQuery || isEditOrAnalysis || isMultiStage || isControlRequest) return null;
    const isExcludedMusicRequest = /\b(ace[- ]?step|audiocraft|audiogen|musicgen[- ]?(?:medium|large)|demucs|stems?|separat(?:e|or|ion)|vocals?|sing(?:ing|er)|lyrics?|cover\s+song|song\s+cover|repaint|extend|continuation|complete\s+(?:this|the)\s+song|hybrid|sound\s+effects?|sfx|speech|narration|voiceover|podcast|tts|bark|xtts|kokoro)\b/i.test(clean);
    const isImageRequest = /\b(image|illustration|picture|artwork|album\s+cover|cover\s+art|poster|logo|photo|portrait)\b/i.test(clean);
    const namesUnrelatedStudio = /\b(render studio|sd webui forge|image studio|comfyui|gif maker|gif story|gif-story|audio ?deck|voice generator|stream ?inject|blender|video studio)\b/i.test(clean);
    const mentionsMinutes = /\b(?:minutes?|mins?)\b/i.test(clean);
    if (isExcludedMusicRequest || isImageRequest || namesUnrelatedStudio || mentionsMinutes) return null;
    for (const match of clean.matchAll(/\b(\d{1,4})\s*(?:-\s*)?(?:seconds?|secs?|s)\b/gi)) {
      const seconds = Number(match[1]);
      if (!Number.isFinite(seconds) || seconds < 1 || seconds > 30) return null;
    }
    return 'music-generation';
  }

  if (jobMode !== 'auto-orchestrate') return null;

  const asksToCreate = /\b(create|generate|draw|make|illustrate|render)\b/i.test(clean);
  const isNegatedOrMetaCreate = /\b(?:don'?t|do not|didn'?t|did not|never|not|wasn'?t|weren'?t|haven'?t|hasn'?t|couldn'?t|cannot|can'?t|failed to|unable to|managed to|supposed to|forgot to|have to approve|need to approve|approve and run)\b[\s\S]{0,30}\b(?:create|generate|draw|make|illustrate|render|image\s+generation)\b/i.test(clean)
    || /\b(?:actually,?\s*i\s+have\s+to|i\s+have\s+to\s+approve)\b/i.test(clean)
    || /^(?:why|how|what|when|where|did you|have you|i don'?t think|i didn'?t|you didn'?t|it didn'?t)\b/i.test(clean);
  if (!asksToCreate || isNegatedOrMetaCreate || isStatusOrQuery || isEditOrAnalysis || isMultiStage) return null;

  const namesRenderStudio = /\b(render studio|sd webui forge)\b|\b(?:with|using|in|via|through|on)\s+forge\b/i.test(clean);
  const namesGifStudio = /\b(gif maker|gif story|gif-story)\b/i.test(clean);
  const namesOtherStudio = /\b(music studio|ace[- ]?step|audio ?deck|stream ?inject|blender|video studio)\b/i.test(clean);

  // Explicit single-image generation in Jinkymark Render Studio (SD WebUI Forge).
  if (namesRenderStudio && !namesGifStudio && !namesOtherStudio) {
    const asksForImage = /\b(image|illustration|picture|artwork)\b/i.test(clean);
    return asksForImage ? 'render-studio-image' : null;
  }

  // Explicit bounded still-panel generation in GIF Maker / GIF Story (never animation/export).
  if (namesGifStudio && !namesRenderStudio && !namesOtherStudio) {
    const asksForAnimation = /\b(animat(?:e|ed|ion)|video|mp4|apng|export|interpolat(?:e|ion)|rife|wan|ltx|loop|ping[- ]?pong)\b/i.test(clean);
    const asksForStillPanel = /\b(panel|still|frame|image|illustration|picture|artwork)\b/i.test(clean);
    return asksForStillPanel && !asksForAnimation ? 'gif-story-panel' : null;
  }

  // Keep standalone HTML/app/puzzle/game builds (e.g. "create a 12 piece puzzle with a vista image")
  // out of the single-image fast path so Live App Preview builds the full app.
  if (promptLooksLikeVibeCodeBuild(clean)) return null;

  // Plain single-image generation defaults to ComfyUI Image Studio when no other studio is named.
  const asksForImage = /\b(image|illustration|picture|artwork)\b/i.test(clean);
  return asksForImage && !namesOtherStudio ? 'image-generation' : null;
}

export type JinkyAutonomousRouteKind = 'direct-executor' | 'task-plan' | 'multi-stage-dag' | 'computer-use' | 'chat';

export interface JinkyAutonomousRoute {
  kind: JinkyAutonomousRouteKind;
  jobMode: JinkyDirectJobMode;
  directJob: JinkyDirectCreativeJob | null;
  capabilityId: string | null;
  operation: string | null;
  requiresApproval: boolean;
  readOnly: boolean;
  reason: string;
}

/**
 * Autonomous pre-response intent resolver for every Jinky job mode.
 * Classifies requests into:
 *  - `direct-executor`: fast-path single-step generation with an existing approval ticket;
 *  - `task-plan`: targeted single-capability operation (read-only status or specialist action);
 *  - `multi-stage-dag`: multi-step creative workflow requiring ordered DAG planning;
 *  - `chat`: informational/conversational request — never triggers execution.
 */
export function resolveJinkyAutonomousRoute(jobMode: JinkyDirectJobMode, prompt: string): JinkyAutonomousRoute {
  const clean = typeof prompt === 'string' ? prompt.trim() : '';
  const chat = (reason: string): JinkyAutonomousRoute => ({
    kind: 'chat',
    jobMode,
    directJob: null,
    capabilityId: null,
    operation: null,
    requiresApproval: false,
    readOnly: true,
    reason,
  });

  if (!clean) return chat('Empty prompt.');
  if (jobMode === 'general-chat') return chat('General Chat never triggers tool or studio execution.');

  const directJob = resolveDirectJinkyCreativeJob(jobMode, clean);
  if (directJob) {
    const mapping: Record<JinkyDirectCreativeJob, { capabilityId: string; operation: string }> = {
      'image-generation': { capabilityId: 'image-studio', operation: 'generate' },
      'render-studio-image': { capabilityId: 'render-studio', operation: 'render-image' },
      'gif-story-panel': { capabilityId: 'gif-story', operation: 'generate-panel' },
      'music-generation': { capabilityId: 'music-studio', operation: 'generate-local' },
    };
    return {
      kind: 'direct-executor',
      jobMode,
      directJob,
      capabilityId: mapping[directJob].capabilityId,
      operation: mapping[directJob].operation,
      requiresApproval: true,
      readOnly: false,
      reason: `Matched exact single-step direct route (${mapping[directJob].capabilityId}:${mapping[directJob].operation}).`,
    };
  }

  const isStatusOrQuery = /\b(status|health|models?|checkpoints?|samplers?|loras?|inventory|projects?|list|index|progress|available|ready|outline|summary|recovery)\b/i.test(clean);
  const isMultiStage = /\b(and then|after that|then use|turn (?:it|this) into|make .* into|combine|composite|storyboard|sequence|batch|pipeline|full workflow|end[- ]to[- ]end)\b/i.test(clean);
  const namesDesktopSurface = /\b(desktop|screen|browser|chrome|edge|firefox|window|file explorer|taskbar|control panel|settings app)\b/i.test(clean);
  const asksForDesktopAction = /\b(open|launch|click|type|press|scroll|drag|move|switch|focus|close|minimize|maximize|navigate|interact|select|enter|upload|download|use|search|find|inspect)\b/i.test(clean);
  const namesDesktopApplication = /\b(blender|unreal|unity|photoshop|premiere|after effects|visual studio|vscode|vs code|notepad|calculator|task manager|terminal|powershell|command prompt|cmd)\b/i.test(clean);
  const namesGenericApplication = /\b(app|application|program|software)\b/i.test(clean);
  const asksToOpenApplication = /\b(open|launch|start|switch to|focus|close|minimize|maximize)\b/i.test(clean);
  const asksForManagedStudioWork = /\b(create|edit|modify|render|generate|import|export|build|model|sculpt|animate|rig|texture|material|scene|asset|character|prop|level|blueprint)\b/i.test(clean);
  const isInstructionalQuestion = /^(how|what|why|when|where|can you explain|could you explain)\b/i.test(clean) || /\b(how do i|how can i|how to|what happens if|why does|where is|can you explain|could you explain|tell me how)\b/i.test(clean);

  const refersToInternalPreviewWindow = /\b(?:live\s+(?:app\s+)?)?preview(?:\s+(?:window|panel|pane|tab|frame))?\b/i.test(clean)
    && !/\b(chrome|edge|firefox|browser|desktop|file explorer|taskbar|notepad|photoshop|blender|unreal|unity|vscode|vs code|terminal|powershell|cmd)\b/i.test(clean);

  if (jobMode === 'auto-orchestrate' && (resolveDirectPuzzleOpenRequest(clean) || promptRequestsSecondBrain(clean))) {
    return chat('Direct built-in view open request handled locally.');
  }

  // Route explicit OS/browser manipulation to the existing consent-gated CUA
  // runtime before creative DAG classification. No desktop action is started
  // here: the user must still review the goal and grant live-session consent.
  if (jobMode === 'auto-orchestrate' && !isInstructionalQuestion && !refersToInternalPreviewWindow && ((namesDesktopSurface && asksForDesktopAction) || ((namesDesktopApplication || namesGenericApplication) && asksToOpenApplication && !(/\b(blender|unreal)\b/i.test(clean) && asksForManagedStudioWork)))) {
    return {
      kind: 'computer-use',
      jobMode,
      directJob: null,
      capabilityId: 'computer-use',
      operation: 'live-session',
      requiresApproval: true,
      readOnly: false,
      reason: 'Explicit desktop/browser interaction routed to the consent-gated Computer-Use Agent.',
    };
  }

  if (jobMode === 'auto-orchestrate' && isMultiStage) {
    return {
      kind: 'multi-stage-dag',
      jobMode,
      directJob: null,
      capabilityId: null,
      operation: null,
      requiresApproval: true,
      readOnly: false,
      reason: 'Detected a multi-stage workflow; prepare an ordered dependency DAG for review and approval.',
    };
  }

  if (jobMode === 'research') {
    return {
      kind: 'task-plan',
      jobMode,
      directJob: null,
      capabilityId: 'github-research',
      operation: 'repository-research',
      requiresApproval: false,
      readOnly: true,
      reason: 'Read-only repository and documentation research.',
    };
  }

  if (jobMode === 'image-editing') {
    const wantsInpaint = /\b(inpaint|mask|erase|remove object|replace background)\b/i.test(clean);
    return {
      kind: 'task-plan',
      jobMode,
      directJob: null,
      capabilityId: 'image-studio',
      operation: wantsInpaint ? 'inpaint' : 'image-edit',
      requiresApproval: true,
      readOnly: false,
      reason: wantsInpaint ? 'Targeted masked inpaint edit in Image Studio.' : 'Image editing operation in Image Studio.',
    };
  }

  if (jobMode === 'audio-generation') {
    if (isStatusOrQuery) {
      const op = /\b(recovery|backup)\b/i.test(clean) ? 'recovery-status'
        : /\b(outline|structure)\b/i.test(clean) ? 'project-outline'
          : /\b(job|take)\b/i.test(clean) ? 'job-status'
            : /\b(projects?|list|index)\b/i.test(clean) ? 'project-index'
              : 'project-summary';
      return {
        kind: 'task-plan',
        jobMode,
        directJob: null,
        capabilityId: 'audio-deck-read',
        operation: op,
        requiresApproval: false,
        readOnly: true,
        reason: `Read-only AudioDeck inspection (${op}).`,
      };
    }
    const op = /\b(cancel|stop)\b/i.test(clean) ? 'cancel-generation'
      : /\b(speaker|voice profile)\b/i.test(clean) ? 'add-speaker'
        : /\b(mark|set)\b.*\bready\b/i.test(clean) ? 'mark-script-row-ready'
          : /\b(script row|script line|line)\b/i.test(clean) && /\b(add|create)\b/i.test(clean) ? 'add-script-row'
            : /\b(scene)\b/i.test(clean) && /\b(add|create)\b/i.test(clean) ? 'add-scene'
              : 'generate-script-row';
    return {
      kind: 'task-plan',
      jobMode,
      directJob: null,
      capabilityId: op === 'cancel-generation' ? 'audio-deck-control' : 'audio-deck',
      operation: op,
      requiresApproval: true,
      readOnly: false,
      reason: `AudioDeck operation (${op}) requires explicit one-use approval.`,
    };
  }

  if (jobMode === 'music-generation') {
    if (/\b(cancel|stop)\b/i.test(clean)) {
      return {
        kind: 'task-plan',
        jobMode,
        directJob: null,
        capabilityId: 'music-studio-control',
        operation: 'cancel-musicgen-generation',
        requiresApproval: true,
        readOnly: false,
        reason: 'Cancelling a local MusicGen Small job requires approval.',
      };
    }
    if (isStatusOrQuery) {
      const op = /\b(tracks?|library)\b/i.test(clean) ? 'inspect-tracks'
        : /\b(engines?|demucs|cached)\b/i.test(clean) ? 'inspect-engines'
          : 'inspect-status';
      return {
        kind: 'task-plan',
        jobMode,
        directJob: null,
        capabilityId: 'music-studio-read',
        operation: op,
        requiresApproval: false,
        readOnly: true,
        reason: `Read-only Music Studio inspection (${op}).`,
      };
    }
    return chat('This music request exceeds the cached MusicGen Small 1–30s instrumental fast path; use Music Studio directly or refine the prompt.');
  }

  if (jobMode === 'gif-animation') {
    if (isStatusOrQuery) {
      const op = /\b(projects?|list|index)\b/i.test(clean) ? 'gif-story-project-index'
        : /\b(run|job|progress)\b/i.test(clean) ? 'gif-story-run-status'
          : 'gif-story-status';
      return {
        kind: 'task-plan',
        jobMode,
        directJob: null,
        capabilityId: 'gif-story-read',
        operation: op,
        requiresApproval: false,
        readOnly: true,
        reason: `Read-only GIF Story inspection (${op}).`,
      };
    }
    const stillOnly = /\b(still|panel|frame)\b/i.test(clean) && !/\b(animat|mp4|apng|export|interpolat|storyboard)\b/i.test(clean);
    return {
      kind: 'task-plan',
      jobMode,
      directJob: null,
      capabilityId: 'gif-story',
      operation: stillOnly ? 'generate-panel' : 'animation',
      requiresApproval: true,
      readOnly: false,
      reason: stillOnly
        ? 'Single bounded still-panel generation in GIF Story.'
        : 'GIF Story animation/export route planned (requires registered executor before dispatch).',
    };
  }

  if (jobMode === '3d-assets') {
    if (isStatusOrQuery) {
      return {
        kind: 'task-plan',
        jobMode,
        directJob: null,
        capabilityId: 'blender-read',
        operation: 'inspect-status',
        requiresApproval: false,
        readOnly: true,
        reason: 'Read-only Blender executable status check.',
      };
    }
    const styled = /\b(bevel|subdivide|wireframe|material|styled|icosphere|plane|camera|brushed steel|crimson carbon|amber gold|emerald glass|matte slate|cobalt satin)\b/i.test(clean);
    return {
      kind: 'task-plan',
      jobMode,
      directJob: null,
      capabilityId: 'blender',
      operation: styled ? 'create-styled-asset' : 'create-primitive-preset',
      requiresApproval: true,
      readOnly: false,
      reason: styled ? 'Bounded styled Blender asset preset.' : 'Fixed Blender primitive preset.',
    };
  }

  if (jobMode === 'website-builder') {
    return {
      kind: 'task-plan',
      jobMode,
      directJob: null,
      capabilityId: 'website-builder',
      operation: 'web-app',
      requiresApproval: true,
      readOnly: false,
      reason: 'Project-scoped website builder workflow.',
    };
  }

  if (jobMode === 'game-builder') {
    return {
      kind: 'task-plan',
      jobMode,
      directJob: null,
      capabilityId: 'game-builder',
      operation: 'game',
      requiresApproval: true,
      readOnly: false,
      reason: 'Offline 2D game starter workflow.',
    };
  }

  if (jobMode === 'project-builder') {
    const readOnlyIntent = /\b(list|read|inspect|show|find|search|summari[sz]e|review|compare|verify)\b/i.test(clean)
      && !/\b(create|update|edit|delete|remove|write|save|move|rename|copy|import|restore|quarantine)\b/i.test(clean);
    const preferredOperation = readOnlyIntent
      ? (/\b(quarantine|deleted|removed)\b/i.test(clean) ? 'quarantine-list' : /\b(file|document|contents?|read)\b/i.test(clean) ? 'read' : 'list')
      : (/\b(move)\b/i.test(clean) ? 'move'
        : /\b(rename)\b/i.test(clean) ? 'rename'
          : /\b(copy)\b/i.test(clean) ? 'copy'
            : /\b(import)\b/i.test(clean) ? 'import'
              : /\b(folder|directory)\b/i.test(clean) ? 'mkdir'
                : /\b(update|edit|modify|replace)\b/i.test(clean) ? 'update'
                  : /\b(delete|remove|archive|quarantine)\b/i.test(clean) ? 'quarantine'
                    : 'create');
    return {
      kind: 'task-plan',
      jobMode,
      directJob: null,
      capabilityId: readOnlyIntent ? 'project-workspace-read' : 'project-workspace-write',
      operation: preferredOperation,
      requiresApproval: !readOnlyIntent,
      readOnly: readOnlyIntent,
      reason: readOnlyIntent
        ? 'Read-only managed project workspace operation.'
        : 'Managed project workspace changes require explicit one-use approval.',
    };
  }

  // Never hijack internal continuation prompts or meta remarks about approving/past turns into a DAG plan.
  const isContinuationOrMetaRemark = /^continue exactly from where your previous response stopped\b/i.test(clean)
    || /\b(?:have to approve|need to approve|approve and run|i don'?t think you|you didn'?t|it didn'?t)\b/i.test(clean);
  if (jobMode === 'auto-orchestrate' && isContinuationOrMetaRemark) {
    return chat('Conversational meta/continuation prompt kept in normal chat.');
  }

  // Standalone browser/HTML builds (such as "create a 12 piece puzzle", "build a snake game",
  // or "make a calculator app") should go straight to the local model so Live App Preview opens
  // immediately instead of detouring into a multi-step DAG planner.
  const mentionsManagedEngineOrWorkspace = /\b(blender|unreal|ue\s*5|godot|studio|audiodeck|streaminject|workspace|project|files?|folders?|directories|repo|repository|github|gitlab|calendar|event|events|email|inbox|gmail|outlook|telegram|slack|discord|notion|trello|jira|google drive|drive|dropbox|onedrive|mcp\s+server)\b/i.test(clean);
  if (jobMode === 'auto-orchestrate' && !isInstructionalQuestion && promptLooksLikeVibeCodeBuild(clean) && !mentionsManagedEngineOrWorkspace) {
    return chat('Standalone interactive app/game/puzzle build routed directly to Live App Preview generation.');
  }

  // General managed-work requests are delegated to the local planner when
  // they clearly name a resource Jinky can inspect or operate. Questions and
  // generic information requests stay conversational.
  const asksForManagedAction = /\b(open|inspect|review|check|read|list|find|search|create|update|edit|delete|remove|organize|summarize|analyse|analyze|compare|verify|build|generate|export|import|run|execute|call|use|send|schedule|invite|reply|forward|archive|label|mark|sync|upload|download|add|book|reserve|reschedule|cancel|accept|decline|respond|draft|get|fetch|lookup|query|retrieve|set|remind|show|view|display|what|who|when|tell)\b/i.test(clean);
  const namesManagedResource = /\b(asset|studio|blender|unreal|audio|video|image|website|game|task|gif|render|music|streaminject|audiodeck|workspace|project|files?|folders?|directories|document|documents|code|source|repository|repo|calendar|event|events|email|inbox|gmail|outlook|telegram|slack|discord|github|gitlab|notion|trello|jira|google drive|drive|dropbox|onedrive|contact|contacts|people|address book|messages|chat|teams|zoom|meeting|meetings|appointment|appointments|reminder|reminders|todo|to-do)\b/i.test(clean);
  const isPureInstructionalQuestion = /^(how|why|where|can you explain|could you explain)\b/i.test(clean)
    || /\b(how do i|how can i|how to|what happens if|why does|where is|can you explain|could you explain|tell me how)\b/i.test(clean);
  const readOnlyLookupAllowed = !isInstructionalQuestion || (!isPureInstructionalQuestion && /\b(calendar|event|events|meeting|meetings|appointment|appointments|reminder|reminders|todo|to-do|email|inbox|gmail|outlook)\b/i.test(clean));
  if (jobMode === 'auto-orchestrate' && readOnlyLookupAllowed && asksForManagedAction && namesManagedResource) {
    const readOnlyIntent = /\b(inspect|review|check|read|list|find|search|summarize|analyse|analyze|compare|verify|get|fetch|lookup|query|retrieve|show|view|display|what|who|when|tell)\b/i.test(clean)
      && !/\b(create|update|edit|delete|remove|organize|build|generate|export|import|run|execute|write|save|move|rename|send|schedule|invite|reply|forward|archive|label|mark|sync|upload|download|add|book|reserve|reschedule|cancel|accept|decline|respond|draft|set|remind)\b/i.test(clean);
    const preferredReadRoute = readOnlyIntent
      ? [
          { pattern: /\bblender\b/i, capabilityId: 'blender-read', operation: 'inspect-status' },
          { pattern: /\b(image studio|comfyui)\b/i, capabilityId: 'image-studio-read', operation: 'inspect-status' },
        ].find(route => route.pattern.test(clean))
      : undefined;
    return {
      kind: 'task-plan',
      jobMode,
      directJob: null,
      capabilityId: preferredReadRoute?.capabilityId ?? null,
      operation: preferredReadRoute?.operation ?? null,
      requiresApproval: !readOnlyIntent,
      readOnly: readOnlyIntent,
      reason: readOnlyIntent
        ? 'Explicit managed-resource inspection routed to the local planner.'
        : 'Explicit managed-resource operation routed to the local planner and approval workflow.',
    };
  }

  // Remaining auto-orchestrate prompts: keep informational requests conversational.
  if (isStatusOrQuery) {
    return chat('Informational/status request kept read-only; no generation job started.');
  }

  return chat('Request did not match a single unambiguous direct executor; use the Task Route Planner to review and approve a DAG.');
}


