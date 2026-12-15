(() => {
  'use strict';
  const guides = {
  "cable-lateral-raise": {
    "id": "cable-lateral-raise",
    "provider": "Gym visual",
    "exerciseName": "cable one arm lateral raise",
    "image": "assets/exercises/cable-lateral-raise.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0192-wEulIzp.gif",
    "techniqueUrl": "https://www.strengthlog.com/cable-lateral-raise/",
    "cues": [
      "Set the pulley low and stand side-on; hold the handle in the farther hand.",
      "Raise the arm out to the side with a soft elbow, up to a comfortable shoulder-height limit.",
      "Keep your torso still and shoulder relaxed; lower slowly."
    ]
  },
  "chest-supported-row": {
    "id": "chest-supported-row",
    "provider": "Gym visual",
    "exerciseName": "dumbbell incline row",
    "image": "assets/exercises/chest-supported-row.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0327-7vG5o25.gif",
    "techniqueUrl": "https://www.strengthlog.com/chest-supported-dumbbell-row/",
    "cues": [
      "Lie chest-down on an incline bench with feet supported.",
      "Let dumbbells hang, then pull elbows toward your hips.",
      "Keep your chest on the pad as you lower slowly."
    ]
  },
  "rope-pushdown": {
    "id": "rope-pushdown",
    "provider": "Gym visual",
    "exerciseName": "cable pushdown (with rope attachment)",
    "image": "assets/exercises/rope-pushdown.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0200-dU605di.gif",
    "techniqueUrl": "https://www.strengthlog.com/tricep-pushdown-with-rope/",
    "cues": [
      "Attach the rope to a high pulley; keep upper arms beside your ribs.",
      "Straighten your elbows, bringing the rope ends toward your thighs.",
      "Return slowly without moving your shoulders or swinging."
    ]
  },
  "reverse-cable-fly": {
    "id": "reverse-cable-fly",
    "provider": "Gym visual",
    "exerciseName": "cable standing cross-over high reverse fly",
    "image": "assets/exercises/reverse-cable-fly.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0225-P5p0j8B.gif",
    "techniqueUrl": "https://www.strengthlog.com/reverse-cable-fly/",
    "cues": [
      "Set the pulleys around shoulder height or slightly higher and take the opposite handles.",
      "Open your arms with a small, steady elbow bend.",
      "Keep your torso still and return under control."
    ]
  },
  "spider-curl": {
    "id": "spider-curl",
    "provider": "Gym visual",
    "exerciseName": "dumbbell prone incline curl",
    "image": "assets/exercises/spider-curl.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0374-mwpPcr1.gif",
    "techniqueUrl": "https://www.strengthlog.com/spider-curl/",
    "cues": [
      "Lie chest-down on an incline bench with dumbbells hanging below your shoulders.",
      "Curl with palms up, keeping upper arms still.",
      "Lower slowly without lifting your chest off the pad."
    ]
  },
  "chest-machine": {
    "id": "chest-machine",
    "provider": "Gym visual",
    "exerciseName": "lever chest press",
    "image": "assets/exercises/chest-machine.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0577-T0yTjgW.gif",
    "techniqueUrl": "https://www.strengthlog.com/machine-chest-press/",
    "cues": [
      "Adjust the seat so handles line up with your chest.",
      "Keep your back against the pad and wrists straight.",
      "Press forward smoothly; return without letting the stack slam."
    ]
  },
  "leg-extension": {
    "id": "leg-extension",
    "provider": "Gym visual",
    "exerciseName": "lever leg extension",
    "image": "assets/exercises/leg-extension.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0585-my33uHU.gif",
    "techniqueUrl": "https://www.strengthlog.com/leg-extension/",
    "cues": [
      "Align your knees with the machine pivot; place the roller above your ankles.",
      "Straighten your knees smoothly while keeping hips seated.",
      "Lower slowly without kicking or slamming the stack."
    ]
  },
  "dumbbell-rdl": {
    "id": "dumbbell-rdl",
    "provider": "Gym visual",
    "exerciseName": "dumbbell romanian deadlift",
    "image": "assets/exercises/dumbbell-rdl.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/1459-rR0LJzx.gif",
    "techniqueUrl": "https://www.strengthlog.com/dumbbell-romanian-deadlift/",
    "cues": [
      "Stand hip-width with soft knees and dumbbells close to your thighs.",
      "Push your hips back, keeping your spine neutral and weights close to your legs.",
      "Stop at a comfortable hamstring stretch; stand by driving your hips forward."
    ]
  },
  "seated-leg-curl": {
    "id": "seated-leg-curl",
    "provider": "Gym visual",
    "exerciseName": "lever seated leg curl",
    "image": "assets/exercises/seated-leg-curl.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0599-Zg3XY7P.gif",
    "techniqueUrl": "https://www.strengthlog.com/seated-leg-curl/",
    "cues": [
      "Align knees with the machine pivot; secure the thigh pad and ankle roller.",
      "Bend your knees to pull the roller down and back.",
      "Keep hips seated and return slowly."
    ]
  },
  "leg-press": {
    "id": "leg-press",
    "provider": "Gym visual",
    "exerciseName": "sled 45° leg press",
    "image": "assets/exercises/leg-press.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0739-10Z2DXU.gif",
    "techniqueUrl": "https://www.strengthlog.com/leg-press/",
    "cues": [
      "Keep your back and hips against the pad; feet flat on the platform.",
      "Lower only as far as you can keep your pelvis supported and knees tracking toes.",
      "Press smoothly without snapping or forcing your knees into lockout."
    ]
  },
  "lat-pulldown": {
    "id": "lat-pulldown",
    "provider": "Gym visual",
    "exerciseName": "cable pulldown",
    "image": "assets/exercises/lat-pulldown.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0198-RVwzP10.gif",
    "techniqueUrl": "https://www.strengthlog.com/lat-pulldown-with-pronated-grip/",
    "cues": [
      "Secure your thighs under the pads and grip the bar just outside shoulder width.",
      "Pull toward the upper chest with elbows moving down.",
      "Return overhead slowly; avoid swinging or pulling behind your neck."
    ]
  },
  "reverse-lunge": {
    "id": "reverse-lunge",
    "provider": "Gym visual",
    "exerciseName": "dumbbell rear lunge",
    "image": "assets/exercises/reverse-lunge.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0381-SSsBDwB.gif",
    "techniqueUrl": "https://www.strengthlog.com/reverse-dumbbell-lunge/",
    "cues": [
      "Hold dumbbells at your sides and step one foot back.",
      "Lower under control, keeping the front foot flat and knee tracking toes.",
      "Push through the front foot to stand; repeat on both sides."
    ]
  },
  "leg-press-calf": {
    "id": "leg-press-calf",
    "provider": "Gym visual",
    "exerciseName": "sled 45° calf press",
    "image": "assets/exercises/leg-press-calf.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0738-qCNVnaU.gif",
    "techniqueUrl": "https://www.strengthlog.com/calf-raise-in-leg-press/",
    "cues": [
      "Place the balls of your feet securely on the platform with heels free.",
      "Keep knees softly extended and move through your ankles.",
      "Lower heels gently, then press through the forefeet; avoid bouncing."
    ]
  },
  "one-arm-row": {
    "id": "one-arm-row",
    "provider": "Gym visual",
    "exerciseName": "dumbbell one arm bent-over row",
    "image": "assets/exercises/one-arm-row.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0292-C0MA9bC.gif",
    "techniqueUrl": "https://www.strengthlog.com/dumbbell-row/",
    "cues": [
      "Support one hand and knee on a bench; plant the opposite foot.",
      "Keep your back neutral and pull the dumbbell toward your lower ribs.",
      "Lower with control without twisting your torso."
    ]
  },
  "hanging-knee-raise": {
    "id": "hanging-knee-raise",
    "provider": "Gym visual",
    "exerciseName": "hanging leg hip raise",
    "image": "assets/exercises/hanging-knee-raise.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/1764-VEcJRo2.gif",
    "techniqueUrl": "https://www.strengthlog.com/hanging-knee-raise/",
    "cues": [
      "Grip the bar securely and settle into a still, supported hang.",
      "Lift bent knees toward your chest with a small pelvic curl.",
      "Lower slowly without swinging; do not hang through shoulder pain."
    ]
  },
  "hammer-curl": {
    "id": "hammer-curl",
    "provider": "Gym visual",
    "exerciseName": "dumbbell hammer curl",
    "image": "assets/exercises/hammer-curl.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0313-slDvUAU.gif",
    "techniqueUrl": "https://www.strengthlog.com/hammer-curl/",
    "cues": [
      "Stand tall with palms facing inward and elbows near your ribs.",
      "Curl the dumbbells without changing your grip.",
      "Lower slowly; avoid swinging or leaning back."
    ]
  },
  "seated-calf-raise": {
    "id": "seated-calf-raise",
    "provider": "Gym visual",
    "exerciseName": "lever seated calf raise",
    "image": "assets/exercises/seated-calf-raise.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0594-bOOdeyc.gif",
    "techniqueUrl": "https://www.strengthlog.com/seated-calf-raise/",
    "cues": [
      "Set the pads above your knees and place forefeet securely on the ledge.",
      "Lower heels gently, then lift them through ankle movement.",
      "Keep knees bent and avoid bouncing."
    ]
  },
  "neutral-pulldown": {
    "id": "neutral-pulldown",
    "provider": "Gym visual",
    "exerciseName": "cable lateral pulldown with v-bar",
    "image": "assets/exercises/neutral-pulldown.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/2616-4c9BhzB.gif",
    "techniqueUrl": "https://www.strengthlog.com/lat-pulldown-with-neutral-grip/",
    "cues": [
      "Secure your thighs and use a comfortable palms-facing handle.",
      "Pull elbows down toward your sides with only a small torso lean.",
      "Control the return overhead without swinging."
    ]
  },
  "barbell-rdl": {
    "id": "barbell-rdl",
    "provider": "Gym visual",
    "exerciseName": "barbell romanian deadlift",
    "image": "assets/exercises/barbell-rdl.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0085-wQ2c4XD.gif",
    "techniqueUrl": "https://www.strengthlog.com/romanian-deadlift/",
    "cues": [
      "Start standing with a soft knee bend and the bar close to your thighs.",
      "Push your hips back; keep the bar near your legs and your back neutral.",
      "Stand tall using your hips; avoid leaning back at the top."
    ]
  },
  "hip-thrust": {
    "id": "hip-thrust",
    "provider": "Gym visual",
    "exerciseName": "barbell lying lifting (on hip)",
    "image": "assets/exercises/hip-thrust.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0058-SNFfUff.gif",
    "techniqueUrl": "https://www.strengthlog.com/hip-thrust/",
    "cues": [
      "Support your upper back on a stable bench; pad the bar across your hip crease.",
      "Drive through planted feet to raise your hips.",
      "Finish with ribs down and torso aligned with thighs; avoid arching your lower back."
    ]
  },
  "cable-woodchop": {
    "id": "cable-woodchop",
    "provider": "Gym visual",
    "exerciseName": "cable twist (up-down)",
    "image": "assets/exercises/cable-woodchop.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0862-fhZQPlV.gif",
    "techniqueUrl": "https://www.strengthlog.com/cable-machine-wood-chop-high-to-low/",
    "cues": [
      "Stand side-on to a high pulley, holding one handle with both hands.",
      "Move diagonally toward the opposite hip with controlled hip and torso rotation.",
      "Let your feet pivot naturally; avoid wrenching your lower back."
    ]
  },
  "rope-hammer-curl": {
    "id": "rope-hammer-curl",
    "provider": "Gym visual",
    "exerciseName": "cable hammer curl (with rope)",
    "image": "assets/exercises/rope-hammer-curl.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0165-HPlPoQA.gif",
    "techniqueUrl": "https://www.strengthlog.com/cable-curl-with-rope/",
    "cues": [
      "Attach the rope to a low pulley and grip it with palms facing each other.",
      "Curl toward your shoulders with elbows held near your sides.",
      "Lower smoothly without leaning back."
    ]
  },
  "dumbbell-lateral-raise": {
    "id": "dumbbell-lateral-raise",
    "provider": "Gym visual",
    "exerciseName": "dumbbell lateral raise",
    "image": "assets/exercises/dumbbell-lateral-raise.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0334-DsgkuIt.gif",
    "techniqueUrl": "https://www.strengthlog.com/dumbbell-lateral-raise/",
    "cues": [
      "Stand tall with softly bent elbows and dumbbells beside your thighs.",
      "Raise arms out and slightly forward, no higher than a comfortable shoulder height.",
      "Lower slowly without shrugging or swinging."
    ]
  },
  "dumbbell-shrug": {
    "id": "dumbbell-shrug",
    "provider": "Gym visual",
    "exerciseName": "dumbbell shrug",
    "image": "assets/exercises/dumbbell-shrug.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0406-NJzBsGJ.gif",
    "techniqueUrl": "https://www.strengthlog.com/dumbbell-shrug/",
    "cues": [
      "Stand tall with dumbbells at your sides and arms straight.",
      "Lift your shoulders straight upward, then lower slowly.",
      "Keep your neck neutral; avoid shoulder circles or elbow bending."
    ]
  },
  "incline-press": {
    "id": "incline-press",
    "provider": "Gym visual",
    "exerciseName": "dumbbell palms in incline bench press",
    "image": "assets/exercises/incline-press.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/1623-8eqjhOl.gif",
    "techniqueUrl": "https://www.muscleandstrength.com/exercises/palms-in-incline-dumbbell-bench-press.html",
    "cues": [
      "Support your head and back on an incline bench; plant your feet.",
      "Keep palms facing each other and wrists above elbows.",
      "Press over your upper chest; lower slowly within a comfortable range."
    ]
  },
  "flat-press": {
    "id": "flat-press",
    "provider": "Gym visual",
    "exerciseName": "dumbbell lying hammer press",
    "image": "assets/exercises/flat-press.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0340-7gdLIXa.gif",
    "techniqueUrl": "https://www.muscleandstrength.com/exercises/palms-in-dumbbell-bench-press.html",
    "cues": [
      "Lie on a flat bench with feet planted and shoulders supported.",
      "Keep palms facing each other throughout the rep.",
      "Press above your chest, then lower with control; avoid a deep shoulder stretch."
    ]
  },
  "low-cable-fly": {
    "id": "low-cable-fly",
    "provider": "Gym visual",
    "exerciseName": "cable low fly",
    "image": "assets/exercises/low-cable-fly.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0179-FVmZVhk.gif",
    "techniqueUrl": "https://www.muscleandstrength.com/exercises/cable-lower-chest-raise.html",
    "cues": [
      "Set both pulleys low and stand in a stable staggered stance.",
      "Sweep your hands upward and inward toward your upper chest.",
      "Keep elbows softly bent; return without overstretching your shoulders."
    ]
  },
  "reverse-pushdown": {
    "id": "reverse-pushdown",
    "provider": "Gym visual",
    "exerciseName": "cable reverse-grip pushdown",
    "image": "assets/exercises/reverse-pushdown.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0207-VjYliFZ.gif",
    "techniqueUrl": "https://www.muscleandstrength.com/exercises/reverse-grip-tricep-extension.html",
    "cues": [
      "Use a high pulley and take an underhand, palms-up grip.",
      "Keep upper arms beside your ribs and extend your elbows toward your thighs.",
      "Keep wrists straight and control the return."
    ]
  },
  "bulgarian-split-squat": {
    "id": "bulgarian-split-squat",
    "provider": "Gym visual",
    "exerciseName": "dumbbell single leg split squat",
    "image": "assets/exercises/bulgarian-split-squat.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/0410-qx4fgX7.gif",
    "techniqueUrl": "https://www.muscleandstrength.com/exercises/one-leg-dumbbell-squat-aka-bulgarian-squat.html",
    "cues": [
      "Rest your back foot on a low bench; plant the front foot firmly.",
      "Bend the front knee and lower your hips, allowing a small forward torso lean.",
      "Push through the front foot to stand; keep the knee tracking your toes."
    ]
  },
  "seated-curl": {
    "id": "seated-curl",
    "provider": "Gym visual",
    "exerciseName": "dumbbell seated bicep curl",
    "image": "assets/exercises/seated-curl.gif",
    "url": "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/1677-xiA6lRr.gif",
    "techniqueUrl": "https://www.muscleandstrength.com/exercises/seated-dumbbell-curl.html",
    "cues": [
      "Sit upright with feet planted and dumbbells beside you.",
      "Curl with palms up and upper arms still beside your ribs.",
      "Lower slowly without rocking your torso."
    ]
  }
};
  const aliases = {
  "Incline dumbbell press, neutral grip": "incline-press",
  "Seated chest press machine": "chest-machine",
  "Lat pulldown": "lat-pulldown",
  "Chest-supported row": "chest-supported-row",
  "Cable lateral raise": "cable-lateral-raise",
  "Reverse cable fly": "reverse-cable-fly",
  "Rope triceps pushdown": "rope-pushdown",
  "Dumbbell spider curl": "spider-curl",
  "45° leg press": "leg-press",
  "Leg extension": "leg-extension",
  "Dumbbell Romanian deadlift": "dumbbell-rdl",
  "Seated leg curl": "seated-leg-curl",
  "Dumbbell reverse lunge": "reverse-lunge",
  "Calf raise on leg press": "leg-press-calf",
  "Hanging knee raise": "hanging-knee-raise",
  "Flat dumbbell press, neutral grip": "flat-press",
  "Single-arm dumbbell row": "one-arm-row",
  "Lat pulldown, comfortable grip": "neutral-pulldown",
  "Low-to-high cable fly": "low-cable-fly",
  "Dumbbell hammer curl": "hammer-curl",
  "Reverse-grip cable pushdown": "reverse-pushdown",
  "Barbell Romanian deadlift": "barbell-rdl",
  "Bulgarian split squat": "bulgarian-split-squat",
  "Barbell hip thrust": "hip-thrust",
  "Seated calf raise": "seated-calf-raise",
  "Cable woodchop": "cable-woodchop",
  "Dumbbell lateral raise": "dumbbell-lateral-raise",
  "Seated dumbbell curl": "seated-curl",
  "Rope pushdown": "rope-pushdown",
  "Rope hammer curl": "rope-hammer-curl",
  "Reverse-grip pushdown": "reverse-pushdown",
  "Dumbbell shrug": "dumbbell-shrug"
};


  const localGuides = new Map(Object.entries(aliases).map(([name, id]) => [name.trim().toLowerCase(), guides[id]]));
  const paths = new Map(Object.values(guides).map(guide => [guide.image, guide]));

  function element(tag, text, attributes = {}) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text) node.textContent = text;
    return node;
  }

  function showDemo(guide, exerciseName) {
    const dialog = element('dialog', '', { class: 'form-member-demo', 'aria-labelledby': 'member-demo-title' });
    const close = element('button', 'Close', { type: 'button', class: 'secondary', autofocus: '' });
    const image = element('img', '', { src: guide.image, width: '180', height: '180', alt: guide.exerciseName });
    const cues = element('details');
    cues.append(element('summary', 'Form cues'));
    const list = element('ol');
    for (const cue of guide.cues) list.append(element('li', cue));
    cues.append(list);
    const source = element('a', '© Gym visual', { href: 'https://gymvisual.com/', target: '_blank', rel: 'noopener noreferrer' });
    const instructions = element('a', 'Technique guide', { href: guide.techniqueUrl, target: '_blank', rel: 'noopener noreferrer' });
    const links = element('div', '', { class: 'member-demo-links' });
    links.append(source, instructions);
    dialog.append(element('h2', exerciseName, { id: 'member-demo-title' }), image, cues, links, close);
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
  }

  window.formExercisePreview = exercise => {
    if (!exercise) return null;
    const guide = paths.get(exercise.demo_reference) || localGuides.get(exercise.name?.trim().toLowerCase());
    if (!guide) return null;
    const preview = element('aside', '', { class: 'member-exercise-preview' });
    const button = element('button', '', {
      type: 'button', class: 'member-gif-trigger', 'aria-label': 'View ' + exercise.name + ' demonstration'
    });
    button.append(element('img', '', { src: guide.image, alt: '', loading: 'lazy', decoding: 'async', width: '110', height: '110' }),
      element('span', 'View demo'));
    button.addEventListener('click', () => showDemo(guide, exercise.name));
    preview.append(button);
    return preview;
  };
})();
