import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveDirectJinkyCreativeJob } from '../src/utils/jinky-direct-job-routing.ts';
test('Auto Orchestrate intercepts clear single-image generation', () => {
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Create an image of a red fox in a snowy forest.'), 'image-generation');
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Draw a watercolor illustration of a lighthouse.'), 'image-generation');
});
test('Auto Orchestrate leaves editing, analysis and multi-stage prompts to the broader planner', () => {
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Enhance this image and remove the background.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Describe this picture.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Create an image and then turn it into an animated GIF.'), null);
});
test('Explicit Image Generation selection routes directly to Image Studio', () => {
  assert.equal(resolveDirectJinkyCreativeJob('image-generation', 'A cyberpunk city at night.'), 'image-generation');
  assert.equal(resolveDirectJinkyCreativeJob('image-generation', ''), null);
});
test('Unrelated explicit job selections are not hijacked', () => {
  assert.equal(resolveDirectJinkyCreativeJob('general-chat', 'Create an image of a cat.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('research', 'Research image generation models.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'Create an image for an album cover.'), null);
});
test('Auto Orchestrate routes explicit Render Studio / Forge txt2img requests directly', () => {
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Generate an image of a whippet using Render Studio.'), 'render-studio-image');
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Create a picture with SD WebUI Forge of a red car.'), 'render-studio-image');
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Make a picture in Forge of a red car.'), 'render-studio-image');
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Render an illustration using Render Studio.'), 'render-studio-image');
  // Status/model/img2img/switch requests must NOT hit direct generation.
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Check Render Studio status and models.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Inpaint an image using Render Studio.'), null);
});
test('Auto Orchestrate routes explicit GIF Maker / GIF Story still-panel requests directly without animation capture', () => {
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Create an image for GIF Story of a whippet winking.'), 'gif-story-panel');
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Draw an illustration in GIF Maker.'), 'gif-story-panel');
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Generate a still panel for GIF Story.'), 'gif-story-panel');
  // Animation, video export, interpolation, status, and sequence prompts stay out of the still-only fast path.
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Create an animated GIF in GIF Maker.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Generate a panel and export MP4 in GIF Story.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'List GIF Story projects.'), null);
});
test('Auto Orchestrate does not hijack requests that name unsupported studios', () => {
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Create an image for my Music Studio album cover.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Create an image and send to StreamInject.'), null);
});
test('Auto Orchestrate still intercepts plain image requests and ones that merely mention the word forge', () => {
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Create an illustration of a blacksmith at a forge.'), 'image-generation');
  assert.equal(resolveDirectJinkyCreativeJob('auto-orchestrate', 'Generate an image of a whippet using Image Studio.'), 'image-generation');
});
test('Explicit Music Generation selection routes only bounded MusicGen Small instrumental prompts', () => {
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'Warm ambient synth pad for 15 seconds.'), 'music-generation');
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'Create a 30s calm piano instrumental.'), 'music-generation');
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', ''), null);
  // Excluded engines, features, durations, status/edit, images, and unrelated studios must fall through.
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'Generate a pop song with ACE-Step.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'Create vocals and lyrics for a chorus.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'Use AudioCraft MusicGen Medium for this track.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'Make a hybrid song combining vocals and music.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'Generate thunder sound effects with AudioGen.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'Separate stems using Demucs.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'Create a cover song and repaint 10 to 20s.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'Extend this song by 15 seconds.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'Generate a 45-second ambient track.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'Generate a 2 minute chill beat.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'Check Music Studio status and models.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'Send audio to AudioDeck.'), null);
  assert.equal(resolveDirectJinkyCreativeJob('music-generation', 'x'.repeat(3001)), null);
});

test('resolveJinkyAutonomousRoute classifies every job mode without auto-executing chat or status queries', async () => {
  const { resolveJinkyAutonomousRoute } = await import('../src/utils/jinky-direct-job-routing.ts');

  const genChat = resolveJinkyAutonomousRoute('general-chat', 'Create an image of a dragon.');
  assert.equal(genChat.kind, 'chat');
  assert.equal(genChat.readOnly, true);

  const direct = resolveJinkyAutonomousRoute('auto-orchestrate', 'Create an image of a red fox.');
  assert.equal(direct.kind, 'direct-executor');
  assert.equal(direct.capabilityId, 'image-studio');
  assert.equal(direct.operation, 'generate');

  const dag = resolveJinkyAutonomousRoute('auto-orchestrate', 'Create an image and then turn it into a storyboard sequence.');
  assert.equal(dag.kind, 'multi-stage-dag');
  assert.equal(dag.requiresApproval, true);

  const desktop = resolveJinkyAutonomousRoute('auto-orchestrate', 'Open Chrome and navigate to my local project dashboard.');
  assert.equal(desktop.kind, 'computer-use');
  assert.equal(desktop.capabilityId, 'computer-use');
  assert.equal(desktop.requiresApproval, true);
  assert.equal(desktop.readOnly, false);
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'Use my browser to search for the project documentation.').kind, 'computer-use');

  const desktopQuestion = resolveJinkyAutonomousRoute('auto-orchestrate', 'How do I open Chrome?');
  assert.equal(desktopQuestion.kind, 'chat');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'Can you tell me how to open Chrome?').kind, 'chat');

  const inpaint = resolveJinkyAutonomousRoute('image-editing', 'Mask and remove object from the background.');
  assert.equal(inpaint.kind, 'task-plan');
  assert.equal(inpaint.operation, 'inpaint');

  const audioStatus = resolveJinkyAutonomousRoute('audio-generation', 'Show project outline.');
  assert.equal(audioStatus.capabilityId, 'audio-deck-read');
  assert.equal(audioStatus.operation, 'project-outline');
  assert.equal(audioStatus.readOnly, true);

  const audioWrite = resolveJinkyAutonomousRoute('audio-generation', 'Create a new speaker profile.');
  assert.equal(audioWrite.capabilityId, 'audio-deck');
  assert.equal(audioWrite.operation, 'add-speaker');
  assert.equal(audioWrite.requiresApproval, true);

  const musicCancel = resolveJinkyAutonomousRoute('music-generation', 'Cancel the running MusicGen job.');
  assert.equal(musicCancel.capabilityId, 'music-studio-control');
  assert.equal(musicCancel.operation, 'cancel-musicgen-generation');

  const musicStatus = resolveJinkyAutonomousRoute('music-generation', 'Check Music Studio status.');
  assert.equal(musicStatus.capabilityId, 'music-studio-read');
  assert.equal(musicStatus.operation, 'inspect-status');
  assert.equal(musicStatus.readOnly, true);

  const gifStatus = resolveJinkyAutonomousRoute('gif-animation', 'List GIF Story projects.');
  assert.equal(gifStatus.capabilityId, 'gif-story-read');
  assert.equal(gifStatus.operation, 'gif-story-project-index');

  const blenderStatus = resolveJinkyAutonomousRoute('3d-assets', 'Check Blender status.');
  assert.equal(blenderStatus.capabilityId, 'blender-read');
  assert.equal(blenderStatus.operation, 'inspect-status');
  assert.equal(blenderStatus.readOnly, true);

  const blenderStyled = resolveJinkyAutonomousRoute('3d-assets', 'Make a brushed steel bevel cube.');
  assert.equal(blenderStyled.capabilityId, 'blender');
  assert.equal(blenderStyled.operation, 'create-styled-asset');

  const research = resolveJinkyAutonomousRoute('research', 'Inspect recent PRs.');
  assert.equal(research.capabilityId, 'github-research');
  assert.equal(research.readOnly, true);

  const web = resolveJinkyAutonomousRoute('website-builder', 'Build a landing page.');
  assert.equal(web.capabilityId, 'website-builder');
  assert.equal(web.operation, 'web-app');

  const game = resolveJinkyAutonomousRoute('game-builder', 'Build a 2D platformer.');
  assert.equal(game.capabilityId, 'game-builder');
  assert.equal(game.operation, 'game');

  const project = resolveJinkyAutonomousRoute('project-builder', 'Update config file in project workspace.');
  assert.equal(project.capabilityId, 'project-workspace-write');
  assert.equal(project.operation, 'update');
  assert.equal(project.requiresApproval, true);
  assert.equal(project.operation, 'update');

  const inspectWorkspace = resolveJinkyAutonomousRoute('auto-orchestrate', 'Inspect the current project workspace files and summarize the structure.');
  assert.equal(inspectWorkspace.kind, 'task-plan');

  const updateWorkspace = resolveJinkyAutonomousRoute('auto-orchestrate', 'Update the project configuration file.');
  assert.equal(updateWorkspace.kind, 'task-plan');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'Open the project file.').kind, 'task-plan');

  const workspaceQuestion = resolveJinkyAutonomousRoute('auto-orchestrate', 'How do I inspect project files?');
  assert.equal(workspaceQuestion.kind, 'chat');

  const calendarRead = resolveJinkyAutonomousRoute('auto-orchestrate', 'Check my calendar for tomorrow.');
  assert.equal(calendarRead.kind, 'task-plan');
  assert.equal(calendarRead.readOnly, true);
  const calendarQuestion = resolveJinkyAutonomousRoute('auto-orchestrate', "What's on my calendar tomorrow?");
  assert.equal(calendarQuestion.kind, 'task-plan');
  assert.equal(calendarQuestion.readOnly, true);
  const meetingQuestion = resolveJinkyAutonomousRoute('auto-orchestrate', 'When is my next project meeting?');
  assert.equal(meetingQuestion.kind, 'task-plan');
  assert.equal(meetingQuestion.readOnly, true);
  const emailRead = resolveJinkyAutonomousRoute('auto-orchestrate', 'Search my Gmail inbox for the latest invoice.');
  assert.equal(emailRead.kind, 'task-plan');
  assert.equal(emailRead.readOnly, true);
  const calendarLookup = resolveJinkyAutonomousRoute('auto-orchestrate', 'Get my calendar events for Friday.');
  assert.equal(calendarLookup.kind, 'task-plan');
  assert.equal(calendarLookup.readOnly, true);
  const emailSend = resolveJinkyAutonomousRoute('auto-orchestrate', 'Send an email to the project team with the release notes.');
  assert.equal(emailSend.kind, 'task-plan');
  assert.equal(emailSend.requiresApproval, true);
  const calendarWrite = resolveJinkyAutonomousRoute('auto-orchestrate', 'Schedule a project review meeting in my calendar.');
  assert.equal(calendarWrite.kind, 'task-plan');
  assert.equal(calendarWrite.requiresApproval, true);
  const meetingWrite = resolveJinkyAutonomousRoute('auto-orchestrate', 'Schedule a meeting with the project team for Friday.');
  assert.equal(meetingWrite.kind, 'task-plan');
  assert.equal(meetingWrite.requiresApproval, true);
  const reminderWrite = resolveJinkyAutonomousRoute('auto-orchestrate', 'Set a reminder to review the release notes tomorrow.');
  assert.equal(reminderWrite.kind, 'task-plan');
  assert.equal(reminderWrite.requiresApproval, true);
  const mixedCalendarWrite = resolveJinkyAutonomousRoute('auto-orchestrate', 'Check my calendar and add a project review event.');
  assert.equal(mixedCalendarWrite.kind, 'task-plan');
  assert.equal(mixedCalendarWrite.readOnly, false);
  assert.equal(mixedCalendarWrite.requiresApproval, true);

  const mcpToolRequest = resolveJinkyAutonomousRoute('auto-orchestrate', 'Use the connected MCP server to list repository issues.');
  assert.equal(mcpToolRequest.kind, 'task-plan');
  assert.equal(mcpToolRequest.readOnly, true);

  const blenderCheck = resolveJinkyAutonomousRoute('auto-orchestrate', 'Check Blender status.');
  assert.equal(blenderCheck.kind, 'task-plan');
  assert.equal(blenderCheck.capabilityId, 'blender-read');
  assert.equal(blenderCheck.readOnly, true);
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'Open Blender.').kind, 'computer-use');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'Launch Notepad.').kind, 'computer-use');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'Open an application.').kind, 'computer-use');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'Use Blender to create a simple scene.').kind, 'task-plan');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'Open Blender and create a simple scene.').kind, 'task-plan');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'Open Unreal and build a game level.').kind, 'task-plan');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'Open Photoshop and edit the image.').kind, 'computer-use');
});

test('Standalone puzzle/game builds bypass DAG/CUA hijack and internal preview requests never route to Computer Use', async () => {
  const { promptLooksLikeVibeCodeBuild, resolveJinkyAutonomousRoute } = await import('../src/utils/jinky-direct-job-routing.ts');

  assert.equal(promptLooksLikeVibeCodeBuild('Genki, create a 12 piece puzzle for me.'), true);
  assert.equal(promptLooksLikeVibeCodeBuild('create me a 12 piece puzzle'), true);
  assert.equal(promptLooksLikeVibeCodeBuild('Make a jigsaw puzzle game with a sunset image.'), true);
  assert.equal(promptLooksLikeVibeCodeBuild('Build a Sudoku board.'), true);
  assert.equal(promptLooksLikeVibeCodeBuild('Create an image of a 12 piece puzzle.'), false);
  assert.equal(promptLooksLikeVibeCodeBuild('Create a 3D model of a puzzle box in Blender.'), false);

  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'create me a 12 piece puzzle').kind, 'chat');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'create a 12 piece puzzle game').kind, 'chat');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'build a snake game').kind, 'chat');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'build a landing page').kind, 'chat');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'Create an image of a 12 piece puzzle.').kind, 'direct-executor');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'Can you open the preview window? I can\'t, it\'s not opened.').kind, 'chat');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'Open the live preview panel.').kind, 'chat');
  // Real browser/OS requests must still route to Computer Use.
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'Now I just want you to open YouTube in Chrome.').kind, 'computer-use');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'Open Chrome and show the preview window.').kind, 'computer-use');
});

test('Complaints, meta approval remarks, Continue prompts, and puzzle+image prompts never hijack to Image Studio or DAG planner', async () => {
  const { resolveDirectJinkyCreativeJob, resolveJinkyAutonomousRoute } = await import('../src/utils/jinky-direct-job-routing.ts');

  assert.equal(
    resolveDirectJinkyCreativeJob('auto-orchestrate', "I don't think you actually managed to create the background image for it, Dinky."),
    null,
  );
  assert.equal(
    resolveJinkyAutonomousRoute('auto-orchestrate', "I don't think you actually managed to create the background image for it, Dinky.").kind,
    'chat',
  );
  assert.equal(
    resolveJinkyAutonomousRoute('auto-orchestrate', 'Actually, I have to approve and run for the image generation first.').kind,
    'chat',
  );
  assert.equal(
    resolveJinkyAutonomousRoute('auto-orchestrate', 'Continue exactly from where your previous response stopped. Do not repeat anything already written, and close any open code fences cleanly.').kind,
    'chat',
  );
  assert.equal(
    resolveDirectJinkyCreativeJob('auto-orchestrate', 'create a 12 piece puzzle with a vista image'),
    null,
  );
  assert.equal(
    resolveJinkyAutonomousRoute('auto-orchestrate', 'I want you to create a 12-piece HTML CSS JavaScript puzzle with a Vista background.').kind,
    'chat',
  );
  // Genuine direct image requests still route straight to Image Studio.
  assert.equal(
    resolveDirectJinkyCreativeJob('auto-orchestrate', 'Create an image of a Vista mountain landscape.'),
    'image-generation',
  );
});

test('Direct puzzle.html open requests and follow-up solve prompts match cleanly without hijacking unrelated requests', async () => {
  const { resolveDirectPuzzleOpenRequest, promptRequestsPuzzleSolve, promptRequestsDesktopPuzzleSolve, resolveJinkyAutonomousRoute } = await import('../src/utils/jinky-direct-job-routing.ts');

  assert.deepEqual(resolveDirectPuzzleOpenRequest('give me a 12 piece puzzle'), { pieceCount: 12, url: '/puzzle.html?n=12' });
  assert.deepEqual(resolveDirectPuzzleOpenRequest('Genki, give me a 24-piece puzzle'), { pieceCount: 24, url: '/puzzle.html?n=24' });
  assert.deepEqual(resolveDirectPuzzleOpenRequest('open a 12-24 puzzle'), { pieceCount: 12, url: '/puzzle.html?n=12' });
  assert.deepEqual(resolveDirectPuzzleOpenRequest('open puzzle.html?n=48'), { pieceCount: 48, url: '/puzzle.html?n=48' });
  assert.deepEqual(resolveDirectPuzzleOpenRequest('pull up a jigsaw puzzle'), { pieceCount: 24, url: '/puzzle.html?n=24' });
  assert.deepEqual(resolveDirectPuzzleOpenRequest('open the puzzle'), { pieceCount: 24, url: '/puzzle.html?n=24' });

  // Custom coding, media, questions, negations, explicit browser opens, and pure solve prompts must NOT match open.
  assert.equal(resolveDirectPuzzleOpenRequest('I want you to create a 12-piece HTML CSS JavaScript puzzle with a Vista background.'), null);
  assert.equal(resolveDirectPuzzleOpenRequest('Create an image of a 24 piece puzzle.'), null);
  assert.equal(resolveDirectPuzzleOpenRequest('How do I solve a 24 piece puzzle?'), null);
  assert.equal(resolveDirectPuzzleOpenRequest("Don't open the puzzle."), null);
  assert.equal(resolveDirectPuzzleOpenRequest('Open puzzle.html in Chrome'), null);
  assert.equal(resolveDirectPuzzleOpenRequest('Solve the puzzle'), null);

  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'open a 24 piece puzzle').kind, 'chat');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'open puzzle.html?n=24').kind, 'chat');
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'open puzzle.html in Chrome').kind, 'computer-use');

  assert.equal(promptRequestsPuzzleSolve('solve it'), true);
  assert.equal(promptRequestsPuzzleSolve('Yes, please solve it.'), true);
  assert.equal(promptRequestsPuzzleSolve('Go ahead and solve the puzzle'), true);
  assert.equal(promptRequestsPuzzleSolve('Can you solve this puzzle?'), true);
  assert.equal(promptRequestsPuzzleSolve('Jinky, Self the Puzzle.'), true);
  assert.equal(promptRequestsPuzzleSolve('Stop asking questions and just solve the puzzle.'), true);
  assert.equal(promptRequestsPuzzleSolve('Stop solving the puzzle'), false);
  assert.equal(promptRequestsPuzzleSolve("Don't solve it"), false);
  assert.equal(promptRequestsPuzzleSolve('How do I solve it?'), false);
  assert.equal(promptRequestsPuzzleSolve('Express yourself on the puzzle'), false);

  assert.equal(promptRequestsDesktopPuzzleSolve('solve it with computer use'), true);
  assert.equal(promptRequestsDesktopPuzzleSolve('solve the puzzle in Chrome'), true);
  assert.equal(promptRequestsDesktopPuzzleSolve('solve the puzzle'), false);
});

test('promptRequestsSecondBrain matches direct 3D Second Brain open requests and ignores negations/questions', async () => {
  const { promptRequestsSecondBrain, resolveJinkyAutonomousRoute } = await import('../src/utils/jinky-direct-job-routing.ts');

  assert.equal(promptRequestsSecondBrain('open my second brain'), true);
  assert.equal(promptRequestsSecondBrain('show me the 3D brain'), true);
  assert.equal(promptRequestsSecondBrain('pull up my brain graph'), true);
  assert.equal(promptRequestsSecondBrain('show my files in 3D'), true);
  assert.equal(promptRequestsSecondBrain("don't open the second brain"), false);
  assert.equal(promptRequestsSecondBrain('how does the second brain work?'), false);
  assert.equal(resolveJinkyAutonomousRoute('auto-orchestrate', 'open my second brain').kind, 'chat');
});

test('promptRequestsCloseSecondBrain matches hands-free close phrases', async () => {
  const { promptRequestsCloseSecondBrain } = await import('../src/utils/jinky-direct-job-routing.ts');

  assert.equal(promptRequestsCloseSecondBrain('close second brain'), true);
  assert.equal(promptRequestsCloseSecondBrain('exit the 3D brain'), true);
  assert.equal(promptRequestsCloseSecondBrain('back to chat'), true);
  assert.equal(promptRequestsCloseSecondBrain("don't close second brain"), false);
});

test('hands-free puzzle helpers handle Chrome/browser open in-app, STT variants, stop commands, and safe URL validation', async () => {
  const {
    resolveInAppPuzzleOpenRequest,
    promptRequestsPuzzleSolve,
    promptRequestsStopAction,
    validateSafePreviewUrl,
  } = await import('../src/utils/jinky-direct-job-routing.ts');

  assert.deepEqual(resolveInAppPuzzleOpenRequest('Open puzzle.html in Chrome'), { pieceCount: 24, url: '/puzzle.html?n=24' });
  assert.deepEqual(resolveInAppPuzzleOpenRequest('open a 48 piece puzzle in my browser'), { pieceCount: 48, url: '/puzzle.html?n=48' });
  assert.equal(resolveInAppPuzzleOpenRequest("don't open puzzle.html"), null);

  assert.equal(promptRequestsPuzzleSolve('sold it'), true);
  assert.equal(promptRequestsPuzzleSolve('auto solve'), true);
  assert.equal(promptRequestsPuzzleSolve('solve'), true);
  assert.equal(promptRequestsPuzzleSolve("don't sold it"), false);

  assert.equal(promptRequestsStopAction('stop'), true);
  assert.equal(promptRequestsStopAction('stop solving'), true);
  assert.equal(promptRequestsStopAction('emergency stop'), true);
  assert.equal(promptRequestsStopAction('abort'), true);
  assert.equal(promptRequestsStopAction('stop by the shop later and tell me about it'), false);

  assert.equal(validateSafePreviewUrl('/puzzle.html?n=24'), '/puzzle.html?n=24');
  assert.equal(validateSafePreviewUrl('https://example.com/page'), 'https://example.com/page');
  assert.equal(validateSafePreviewUrl('//evil.example/path'), null);
  assert.equal(validateSafePreviewUrl('javascript:alert(1)'), null);
  assert.equal(validateSafePreviewUrl('data:text/html,<script>alert(1)</script>'), null);
});
