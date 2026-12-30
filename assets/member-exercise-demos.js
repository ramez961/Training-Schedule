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
  "Hip thrust": "hip-thrust",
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
  const writtenCues = new Map(Object.entries({
  "Barbell rear shrugs": "With the bar behind your thighs, lift your shoulders straight up and lower slowly. Keep your elbows straight.",
  "Barbell row, close reverse grip": "Hinge at the hips with an underhand grip. Pull toward your waist without swinging your torso.",
  "Cable curl": "Stand facing a low pulley. Keep your upper arms still as you curl the handle and lower it.",
  "Cable overhead extension": "Face away from the pulley and bend your elbows to lower the handle behind your head. Extend without arching your back.",
  "Cable row, medium grip": "Sit tall with your feet braced. Pull the handle toward your lower ribs and release slowly.",
  "Close-grip dumbbell press": "Lie on a bench with the dumbbells close together. Lower beside your chest with your elbows tucked, then press up.",
  "Deadlift": "Set the bar over midfoot, brace and lift it close to your legs. Lower by hinging at the hips.",
  "Dips": "Support yourself on the bars. Bend your elbows through a comfortable range, then press back up without bouncing.",
  "Donkey or single-leg calf raises": "With your forefoot supported, lower your heel under control and rise onto your toes. Hold a stable support for balance.",
  "Flat bench press": "Keep your feet planted and shoulder blades steady. Lower the bar toward your chest, then press it back up under control.",
  "Flat dumbbell flyes": "Lie on a flat bench with a slight elbow bend. Open your arms in an arc, then bring the dumbbells together over your chest.",
  "Fly machine": "Adjust the seat so the handles align with your chest. Bring your arms together and let them return slowly.",
  "Incline dumbbell press": "Plant your feet and keep your shoulder blades steady against the incline bench. Lower the dumbbells to either side of your upper chest and press up.",
  "Incline dumbbell rows": "Lie chest-down on the incline bench. Pull the dumbbells toward your ribs and lower without lifting your chest.",
  "Incline prone rear raise": "Lie chest-down on the incline bench. With soft elbows, raise your arms out to the sides and lower slowly.",
  "One-arm cable reverse": "Use an underhand grip on a high pulley. Keep your elbow at your side while straightening your arm.",
  "Preacher EZ curl": "Keep your upper arms on the pad. Curl the EZ bar smoothly and lower it without bouncing at the bottom.",
  "Pulldown, close grip": "Hold the close-grip attachment with your chest up. Pull toward the upper chest and let your arms extend under control.",
  "Rear pulldown, wide grip": "Use a light load and keep your neck neutral. If lowering behind the head feels restricted or uncomfortable, ask your coach for a front pulldown option.",
  "Reverse barbell lunges": "With the bar stable across your upper back, step back and bend both knees. Drive through the front foot to return.",
  "Reverse fly machine": "Set the handles at shoulder height and face the pad. Sweep your arms back with soft elbows, then return slowly.",
  "Reverse wrist curls": "Rest your forearms on a bench with palms down. Raise the backs of your hands and lower slowly.",
  "Rotary behind": "Align your hip with the machine pivot. Drive the working leg backward without arching your lower back.",
  "Rotary hip side": "Align your hip with the machine pivot. Move the working leg out to the side with your pelvis steady.",
  "Seated dumbbell overhead press": "Keep your feet flat and ribs down against the bench. Press the dumbbells overhead and lower them to shoulder height.",
  "Seated hammer curl": "Sit tall, hold the dumbbells with palms facing in, and curl without swinging your upper arms.",
  "Squats": "Brace and sit down between your hips, keeping your heels grounded and knees tracking over your toes. Stand smoothly.",
  "Standing barbell curl": "Hold the bar with palms up, elbows near your sides. Curl and lower without leaning back.",
  "Standing calf raises": "Stand on the balls of your feet with support. Raise both heels, pause, and lower slowly.",
  "Wide-stance front squat": "Keep your elbows high in the front rack. Use a comfortable wide stance and keep your knees tracking over your toes.",
  "Wide-stance sumo leg press": "Set your feet wide on the platform. Let your knees follow your toes and stop before your pelvis rolls off the pad.",
  "Wrist curls": "Rest your forearms on a bench with palms up. Curl through the wrists and lower under control.",
  "Wrist roller": "Hold the roller steady and wind the cord by alternating hands. Unwind it slowly without swinging the weight."
}).map(([name, cue]) => [name.toLowerCase(), cue]));

  const matchedGifs = new Map(Object.entries({
  "Barbell row, close reverse grip": "0118-SzX3uzM",
  "Cable curl": "0868-G08RZcQ",
  "Cable overhead extension": "0194-2IxROQ1",
  "Close-grip dumbbell press": "1731-7jGOBF3",
  "Deadlift": "0032-ila4NZS",
  "Dips": "0814-X6C6i5Y",
  "Donkey or single-leg calf raises": "0284-u5ESqzH",
  "Flat bench press": "0025-EIeI8Vf",
  "Flat dumbbell flyes": "0308-yz9nUhF",
  "Fly machine": "0596-v3xmPAR",
  "Incline dumbbell press": "0314-ns0SIbU",
  "Incline dumbbell rows": "0327-7vG5o25",
  "Incline prone rear raise": "0326-vYk8lqw",
  "One-arm cable reverse": "0231-sYCcnon",
  "Preacher EZ curl": "1627-hacCyUv",
  "Pulldown, close grip": "2616-4c9BhzB",
  "Rear pulldown, wide grip": "1325-CmEr4pM",
  "Reverse barbell lunges": "0078-VaP75jl",
  "Reverse fly machine": "0602-myfUsKf",
  "Reverse wrist curls": "1411-yzYH9pI",
  "Seated dumbbell overhead press": "0405-znQUdHY",
  "Seated hammer curl": "1678-IGtBdNT",
  "Squats": "0043-qXTaZnJ",
  "Standing barbell curl": "0031-25GPyDY",
  "Standing calf raises": "1490-6HmFgmx",
  "Wrist curls": "1412-SJAA2IQ",
  "Wide-stance sumo leg press": "0740-tj41Nu6",
  "Wrist roller": "0859-bd5b860"
})
    .map(([name, asset]) => [name.toLowerCase(), asset]));

  const externalDemos = new Map(Object.entries({
  "Barbell rear shrugs": "https://www.muscleandstrength.com/exercises/behind-the-back-barbell-shrug.html",
  "Cable row, medium grip": "https://www.youtube.com/watch?v=ASQh5zTo5QM",
  "One-arm cable reverse": "https://www.youtube.com/watch?v=nt7YrUb5Y2I",
  "Rotary behind": "https://www.youtube.com/watch?v=FCkdUuz-X3I",
  "Rotary hip side": "https://www.youtube.com/watch?v=FCkdUuz-X3I",
  "Wide-stance front squat": "https://www.muscleandstrength.com/exercises/wide-stance-front-squat",
  "Wide-stance sumo leg press": "https://www.youtube.com/watch?v=-GQmMVFQLSw"
})
    .map(([name, url]) => [name.toLowerCase(), url]));

  const datasetRevision = '7455efae41b330c265e7cd4b78dfa848e7ce5ebd';
  function datasetGuide(asset, exercise, cues) {
    const file = datasetRevision + '/videos/' + asset + '.gif';
    return {
      image: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/' + file,
      url: 'https://github.com/hasaneyldrm/exercises-dataset/blob/' + file,
      exerciseName: exercise.name, provider: 'Gym visual', cues
    };
  }

  function exerciseGuide(exercise) {
    const name = exercise.name?.trim().toLowerCase();
    const reference = exercise.demo_reference;
    const namedGuide = localGuides.get(name);
    const cue = writtenCues.get(name);
    const imported = /^gymvisual:([0-9]+-[A-Za-z0-9]+)$/.exec(reference || '');
    if (imported) return datasetGuide(imported[1], exercise, namedGuide?.cues || (cue ? [cue] : []));
    if (paths.has(reference)) return paths.get(reference);
    if (/^assets\/exercises\/[a-z0-9][a-z0-9_-]*\.gif$/i.test(reference || '')) {
      return { image: reference, exerciseName: exercise.name, cues: namedGuide?.cues || (cue ? [cue] : []) };
    }
    const datasetAsset = matchedGifs.get(name);
    if (datasetAsset) {
      const file = datasetAsset === '0327-7vG5o25' ? 'chest-supported-row.gif' : datasetAsset + '.gif';
      return { image: 'assets/exercises/' + file, exerciseName: exercise.name, provider: 'Gym visual',
        url: "https://github.com/hasaneyldrm/exercises-dataset/blob/main/videos/" + datasetAsset + '.gif', cues: cue ? [cue] : [] };
    }
    return namedGuide || (cue ? { cues: [cue], externalDemo: externalDemos.get(name) } : null);
  }

  window.formExerciseGuide = exerciseGuide;

  function element(tag, text, attributes = {}) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text) node.textContent = text;
    return node;
  }


  window.formExercisePreview = (exercise, dialog) => {
    const guide = exerciseGuide(exercise);
    if (!guide) return null;
    const preview = element('div', '', { class: 'exercise-preview' });
    const button = element('button', '', {
      type: 'button', class: 'gif-trigger', 'aria-label': 'View ' + exercise.name + ' demonstration'
    });
    if (!guide.image) {
      button.textContent = 'Form cues';
      button.className = 'reset';
      preview.append(button);
    }
    const alt = guide.image ? guide.exerciseName : '';
    if (guide.image) button.append(element('img', '', {
      src: guide.image, alt, loading: 'lazy', decoding: 'async', width: '110', height: '110'
    }), element('span', 'Tap to view'));
    button.addEventListener('click', () => {
      const image = dialog.querySelector('#demoImage');
      dialog.querySelector('#demoTitle').textContent = exercise.name;
      image.hidden = !guide.image;
      dialog.querySelector('.demo-size').hidden = !guide.image;
      dialog.querySelector('.demo-source').hidden = !guide.provider;
      const external = dialog.querySelector('#demoExternal');
      external.hidden = !guide.externalDemo;
      if (guide.externalDemo) external.href = guide.externalDemo;
      else external.removeAttribute('href');
      dialog.querySelector('#demoCues').hidden = !guide.cues.length;
      if (guide.image) image.src = guide.image;
      else image.removeAttribute('src');
      image.alt = alt;
      dialog.querySelector('#demoCueList').replaceChildren(...guide.cues.map(cue => element('li', cue)));
      dialog.querySelector('#demoCues').open = !guide.image;
      if (guide.provider) {
        dialog.querySelector('#demoSource').href = guide.url;
        const technique = dialog.querySelector('#demoTechnique');
        technique.hidden = !guide.techniqueUrl;
        if (guide.techniqueUrl) technique.href = guide.techniqueUrl;
        else technique.removeAttribute('href');
      }
      dialog.showModal();
    });
    if (guide.image) preview.append(button);
    if (guide.provider) preview.append(element('a', '© ' + guide.provider, {
      class: 'thumb-credit', href: 'https://gymvisual.com/', target: '_blank', rel: 'noopener noreferrer'
    }));
    return preview;
  };
})();
