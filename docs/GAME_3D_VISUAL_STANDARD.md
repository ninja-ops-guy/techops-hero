# Game 3D Visual Standard

**Status:** creator-approved visual direction. Applies to every in-game 3D render, model presentation, cinematic, and new render prototype.

The attached 2026-11-29 screen recording establishes the general look: **cinematic comic-book imagery rendered with convincing 3D form**. Treat it as a visual target alongside every other creator-approved video and GIF. The most recently supplied clip supplements the earlier approved set; it never replaces it.

## Visual target

- Build readable three-dimensional forms with expressive, comic-book surface treatment: painterly textures, decisive silhouettes, controlled detail, and visible material character.
- Stage scenes with cinematic depth, layered foreground and background, motivated camera framing, and strong warm/cool lighting. Use atmosphere and bloom with restraint so faces, hands, costumes, dogs, and gameplay hazards stay legible.
- Keep character proportions, face shapes, hair, clothing, signature accessories, and emotional acting consistent with their approved references. K, Iona, Mike, Katrin, and Manchez must remain recognizable across camera distance, lighting, and movement.
- Animate with grounded weight, clear anticipation and follow-through, readable contact, and purposeful camera motion. Prevent foot sliding, broken contact, model intersections, and motion that obscures the action.
- Give environments the same cinematic finish while preserving gameplay contrast, navigation cues, and readable combat silhouettes.
- Preserve a coherent look across High, Balanced, Performance, and retro presentations. Lower settings may reduce effects or mesh detail; they must not change identity, palette, composition, or readability.

This standard describes a stylized 3D comic-cinematic target. It does not require photorealism. It also does not authorize changes to canon, character designs, or approved story content.

## Binding reference set

Use the complete creator-approved video and GIF set as a shared visual reference library for future game renders. This includes:

1. The creator-supplied screen recording dated 2026-11-29.
2. The creator-approved Sector 4 crash replacement video.
3. The creator-approved Volume II video.
4. Every other video and GIF the creator approved in earlier reviews or handoffs.

Keep earlier approvals active when adding a reference. Do not substitute generated drafts, unapproved prototypes, or later variants for an approved source. The reference register now catalogs seven earlier supplied portrait MP4 cinematic references, this 2026-11-29 render-direction recording, and the known Sector 4 crash and Volume II references. Every other previously approved video and GIF also remains in scope. An item remains a style reference even when its specific content is not being reproduced.

## Required review before a 3D visual change can merge

See [the in-game 3D cinematic render reference](IN_GAME_3D_CINEMATIC_RENDER_REFERENCE.md) for the seven supplied portrait clips and their detailed camera, acting, material, lighting, motion, and scene-integration guidance. Every pull request that changes a game 3D model, render, material, shader, cinematic, or 3D animation must include `docs/3d-visual-reviews/PR-<number>.md`, completed from `docs/3d-visual-reviews/TEMPLATE.md`.

The review packet must:

- identify the changed assets and the in-game scenes/cameras where they appear;
- confirm that the reviewer compared the result against the entire approved video/GIF reference set, including prior approvals;
- include side-by-side evidence from the changed render and the approved references, or explain any unavailable source and keep that item listed as not checked;
- record creator approval as **APPROVED** before merge;
- pass the style, identity, composition, motion, gameplay readability, and graphics-setting checks in the template.

A missing review packet, unchecked approved-video reference, failed visual check, or absent creator approval blocks the change. A passing code or asset-integrity test does not waive visual review. If review evidence cannot establish a pass, hold the 3D change for revision.

## Ownership and updates

The creator may add or retire references explicitly. Adding a video never silently removes an earlier approval. Update the reference register and the review packet checklist whenever the approved set changes.