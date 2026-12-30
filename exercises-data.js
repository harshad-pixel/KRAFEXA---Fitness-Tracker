// exercises-data.js
// Global exercise catalogue. Loaded before exercises.js and app.js.
//
// Data shape:
//   id               — unique, lowercase-with-hyphens
//   name             — display name
//   type             — matches the type-tab label
//   equipment        — plain string
//   difficulty       — 'Beginner' | 'Intermediate' | 'Advanced'
//   primaryMuscles   — from the fixed muscle list below
//   secondaryMuscles — from the fixed muscle list below
//   image            — path to first image, or null
//   images           — array of all image paths (may be empty)
//   description      — 1–2 sentences
//   steps            — 4–6 strings
//   tips             — 2–3 strings
//   mistakes         — 2–3 strings
//
// CC0 1.0 illustrations from https://github.com/hitmanrepo/open-exercise-illustrations
// are stored at images/exercises/<id>/{start,end,mid,hold}.webp.
//
// Fixed muscle list:
//   Chest, Upper chest, Lats, Upper back, Lower back, Traps,
//   Front shoulders, Side shoulders, Rear shoulders,
//   Biceps, Triceps, Forearms,
//   Quads, Hamstrings, Glutes, Calves,
//   Abs, Obliques, Hip flexors, Full body

const EXERCISES = [

  // ── Chest (8 exercises) ──────────────────────────────────────

  {
    id: 'barbell-bench-press',
    name: 'Barbell Bench Press',
    type: 'Chest',
    equipment: 'Barbell, flat bench',
    difficulty: 'Intermediate',
    primaryMuscles: ['Chest'],
    secondaryMuscles: ['Triceps', 'Front shoulders'],
    image: 'images/exercises/barbell-bench-press/start.webp',
    images: [
      'images/exercises/barbell-bench-press/start.webp',
      'images/exercises/barbell-bench-press/end.webp'
    ],
    description: 'The barbell bench press is the most widely used upper-body strength exercise, training the pectorals, triceps and front deltoids under heavy load.',
    steps: [
      'Lie flat on the bench with your eyes directly under the bar.',
      'Grip the bar slightly wider than shoulder-width, thumbs wrapped around it.',
      'Unrack the bar and hold it over your chest with arms straight.',
      'Brace your core and lower the bar under control to your mid-chest.',
      'Press the bar back up in a slight arc until your arms are fully extended.'
    ],
    tips: [
      'Keep your shoulder blades squeezed together and pushed into the bench throughout.',
      'Plant your feet flat on the floor for a stable base.'
    ],
    mistakes: [
      'Bouncing the bar off the chest — lower it with control.',
      'Flaring elbows out to 90°; keep them at roughly 45–75° to protect the shoulder.'
    ]
  },

  {
    id: 'incline-dumbbell-press',
    name: 'Incline Dumbbell Press',
    type: 'Chest',
    equipment: 'Dumbbells, incline bench (30–45°)',
    difficulty: 'Beginner',
    primaryMuscles: ['Upper chest'],
    secondaryMuscles: ['Triceps', 'Front shoulders'],
    image: 'images/exercises/incline-dumbbell-press/start.webp',
    images: [
      'images/exercises/incline-dumbbell-press/start.webp',
      'images/exercises/incline-dumbbell-press/end.webp'
    ],
    description: 'Performed on an incline bench, this press shifts emphasis to the upper pectorals and lets each arm move independently to correct strength imbalances.',
    steps: [
      'Set the bench to 30–45° and sit with a dumbbell on each knee.',
      'Kick the dumbbells up as you lean back, holding them at shoulder level.',
      'Press the dumbbells up and slightly inward until your arms are straight.',
      'Lower them slowly back to shoulder level with elbows at roughly 60° to your torso.'
    ],
    tips: [
      'Keep your wrists stacked over your elbows throughout.',
      'A 30° incline targets the upper chest more directly than 45°.'
    ],
    mistakes: [
      'Setting the incline too steep, which turns it into a shoulder press.',
      'Using a weight so heavy that you cannot control the descent.'
    ]
  },

  {
    id: 'cable-fly',
    name: 'Cable Fly',
    type: 'Chest',
    equipment: 'Cable machine, D-handles',
    difficulty: 'Beginner',
    primaryMuscles: ['Chest'],
    secondaryMuscles: ['Front shoulders'],
    image: 'images/exercises/cable-fly/start.webp',
    images: [
      'images/exercises/cable-fly/start.webp',
      'images/exercises/cable-fly/end.webp'
    ],
    description: 'The cable fly provides constant tension on the pectorals throughout the full range of motion, making it an effective isolation or finishing movement.',
    steps: [
      'Set both pulleys at chest height and attach D-handles.',
      'Stand in the centre with one foot slightly forward for balance.',
      'Hold a handle in each hand with palms facing each other, arms slightly bent.',
      'Bring your hands together in a wide arc in front of you.',
      'Squeeze your chest at peak contraction, then return slowly to the start.'
    ],
    tips: [
      'Keep a consistent, soft bend in the elbows throughout — do not press.',
      'Adjust pulley height: low-to-high targets upper chest; high-to-low targets lower chest.'
    ],
    mistakes: [
      'Turning it into a press by bending the elbows too much.',
      'Letting the weight stack crash back — control the eccentric phase.'
    ]
  },

  {
    id: 'push-up',
    name: 'Push-up',
    type: 'Chest',
    equipment: 'None',
    difficulty: 'Beginner',
    primaryMuscles: ['Chest'],
    secondaryMuscles: ['Triceps', 'Front shoulders', 'Abs'],
    image: 'images/exercises/push-up/start.webp',
    images: [
      'images/exercises/push-up/start.webp',
      'images/exercises/push-up/end.webp'
    ],
    description: 'The push-up trains the chest, triceps and shoulders while requiring core stability, and can be scaled for any level with no equipment.',
    steps: [
      'Start in a high plank with hands slightly wider than shoulder-width.',
      'Keep your body in a straight line from head to heels; brace your core.',
      'Lower your chest toward the floor, elbows at roughly 45° to your sides.',
      'Stop just before your chest touches, then push back up to the start.'
    ],
    tips: [
      'If full push-ups are too hard, begin with knees on the floor.',
      'To increase difficulty, elevate your feet or wear a weighted vest.'
    ],
    mistakes: [
      'Sagging hips, which strains the lower back.',
      'Partial range of motion — aim to get your chest close to the floor each rep.'
    ]
  },

  {
    id: 'dumbbell-pullover',
    name: 'Dumbbell Pullover',
    type: 'Chest',
    equipment: 'Dumbbell, flat bench',
    difficulty: 'Beginner',
    primaryMuscles: ['Chest'],
    secondaryMuscles: ['Lats', 'Triceps'],
    image: 'images/exercises/dumbbell-pullover/start.webp',
    images: [
      'images/exercises/dumbbell-pullover/start.webp',
      'images/exercises/dumbbell-pullover/end.webp'
    ],
    description: 'The dumbbell pullover stretches and contracts the chest and lats through a long arc, making it one of the few exercises that hits both muscle groups in a single movement.',
    steps: [
      'Lie across a flat bench with only your upper back supported; feet flat on the floor.',
      'Hold one dumbbell with both hands, arms extended above your chest.',
      'Lower the dumbbell back and down in an arc until your arms are roughly level with your head.',
      'Pull the dumbbell back over your chest to the starting position.',
      'Keep a slight bend in the elbows throughout.'
    ],
    tips: [
      'Focus on feeling a deep stretch in the chest at the bottom of the movement.',
      'Use a moderate weight — this is a stretch-and-contract exercise, not a max-effort lift.'
    ],
    mistakes: [
      'Bending the elbows too much, which shifts load to the triceps instead of the chest.',
      'Lowering the weight so far that the shoulder joint is stressed — stop when you feel a full stretch.'
    ]
  },

  {
    id: 'decline-bench-press',
    name: 'Decline Bench Press',
    type: 'Chest',
    equipment: 'Barbell, decline bench',
    difficulty: 'Intermediate',
    primaryMuscles: ['Chest'],
    secondaryMuscles: ['Triceps', 'Front shoulders'],
    image: 'images/exercises/decline-bench-press/start.webp',
    images: [
      'images/exercises/decline-bench-press/start.webp',
      'images/exercises/decline-bench-press/end.webp'
    ],
    description: 'The decline bench press trains the chest from a declined angle, adding a different pressing variation to a chest program.',
    steps: [
      'Lie on the decline bench and secure your feet under the pads.',
      'Grip the bar slightly wider than shoulder-width and unrack it over your lower chest.',
      'Lower the bar under control toward your lower chest, keeping your wrists over your elbows.',
      'Press the bar back to the starting position without bouncing it off your chest.'
    ],
    tips: [
      'Use a spotter when lifting heavy or unracking from a decline position.',
      'Keep your upper back supported and your feet secured throughout the set.'
    ],
    mistakes: [
      'Bouncing the bar off the chest instead of controlling the lowering phase.',
      'Lifting your hips or losing stable contact with the bench.'
    ]
  },

  {
    id: 'machine-chest-press',
    name: 'Machine Chest Press',
    type: 'Chest',
    equipment: 'Chest press machine',
    difficulty: 'Beginner',
    primaryMuscles: ['Chest'],
    secondaryMuscles: ['Triceps', 'Front shoulders'],
    image: 'images/exercises/machine-chest-press/start.webp',
    images: [
      'images/exercises/machine-chest-press/start.webp',
      'images/exercises/machine-chest-press/end.webp'
    ],
    description: 'The machine chest press provides a guided pressing path for training the chest, triceps and front shoulders.',
    steps: [
      'Adjust the seat so the handles are level with the middle of your chest.',
      'Sit with your back against the pad and grip the handles firmly.',
      'Press the handles forward until your arms are nearly straight.',
      'Return slowly until your elbows are just behind your torso, then repeat.'
    ],
    tips: [
      'Keep your shoulders relaxed against the pad and wrists aligned with your forearms.',
      'Choose a weight that lets you control both the press and return.'
    ],
    mistakes: [
      'Setting the seat too low or high, which changes the pressing path.',
      'Letting the weight stack drop quickly on the return.'
    ]
  },

  {
    id: 'chest-dip',
    name: 'Chest Dip',
    type: 'Chest',
    equipment: 'Parallel bars',
    difficulty: 'Intermediate',
    primaryMuscles: ['Chest'],
    secondaryMuscles: ['Triceps', 'Front shoulders'],
    image: 'images/exercises/chest-dip/start.webp',
    images: [
      'images/exercises/chest-dip/start.webp',
      'images/exercises/chest-dip/end.webp'
    ],
    description: 'The chest dip uses a forward-leaning body position to emphasize the chest during a bodyweight push.',
    steps: [
      'Grip the parallel bars and support yourself with your arms straight.',
      'Lean your torso slightly forward and bend your elbows to lower under control.',
      'Stop at a comfortable depth where your shoulders remain stable.',
      'Press through your hands to return to the top without swinging.'
    ],
    tips: [
      'Use an assisted dip machine or keep your feet supported if bodyweight dips are too difficult.',
      'Keep the movement smooth and use a range of motion that feels comfortable.'
    ],
    mistakes: [
      'Dropping too deep and allowing the shoulders to roll forward.',
      'Kipping or swinging to drive out of the bottom position.'
    ]
  },

  // ── Back (8 exercises) ───────────────────────────────────────

  {
    id: 'pull-up',
    name: 'Pull-up',
    type: 'Back',
    equipment: 'Pull-up bar',
    difficulty: 'Intermediate',
    primaryMuscles: ['Lats'],
    secondaryMuscles: ['Biceps', 'Rear shoulders', 'Abs'],
    image: 'images/exercises/pull-up/start.webp',
    images: [
      'images/exercises/pull-up/start.webp',
      'images/exercises/pull-up/end.webp'
    ],
    description: 'The pull-up is one of the best upper-body pulling exercises, developing the lats, biceps and rear shoulders simultaneously using only bodyweight.',
    steps: [
      'Hang from a pull-up bar with an overhand grip slightly wider than shoulder-width.',
      'Let your arms fully extend and your shoulders relax slightly at the bottom.',
      'Pull your shoulder blades down and together, then pull your chest toward the bar.',
      'Continue until your chin clears the bar.',
      'Lower yourself under control back to a full hang.'
    ],
    tips: [
      'Think about pulling your elbows down toward your hips rather than pulling with your hands.',
      'Cross your feet behind you to reduce swinging.'
    ],
    mistakes: [
      'Kipping or swinging to get reps — use strict form for strength development.',
      'Not reaching full extension at the bottom, which shortens the range of motion.'
    ]
  },

  {
    id: 'barbell-row',
    name: 'Barbell Bent-over Row',
    type: 'Back',
    equipment: 'Barbell',
    difficulty: 'Intermediate',
    primaryMuscles: ['Lats', 'Upper back'],
    secondaryMuscles: ['Biceps', 'Rear shoulders', 'Lower back'],
    image: 'images/exercises/barbell-row/start.webp',
    images: [
      'images/exercises/barbell-row/start.webp',
      'images/exercises/barbell-row/end.webp'
    ],
    description: 'The bent-over row is a cornerstone back exercise that builds thickness across the lats, rhomboids and traps while also demanding significant lower-back and core stability.',
    steps: [
      'Stand with feet hip-width apart and hinge forward until your torso is about 45° to the floor.',
      'Hold the bar with an overhand grip slightly wider than shoulder-width, arms hanging straight down.',
      'Pull the bar toward your lower ribcage, leading with your elbows.',
      'Squeeze your shoulder blades together at the top.',
      'Lower the bar under control back to the start.'
    ],
    tips: [
      'Keep your lower back flat — a rounded spine under a loaded bar is an injury risk.',
      'Pull the bar to your stomach, not your chest, to maximise lat engagement.'
    ],
    mistakes: [
      'Using momentum by jerking the torso upright to swing the bar.',
      'Letting the bar drift away from the body, which reduces lat activation.'
    ]
  },

  {
    id: 'lat-pulldown',
    name: 'Lat Pulldown',
    type: 'Back',
    equipment: 'Cable machine, wide-grip bar',
    difficulty: 'Beginner',
    primaryMuscles: ['Lats'],
    secondaryMuscles: ['Biceps', 'Rear shoulders', 'Traps'],
    image: 'images/exercises/lat-pulldown/start.webp',
    images: [
      'images/exercises/lat-pulldown/start.webp',
      'images/exercises/lat-pulldown/end.webp'
    ],
    description: 'The lat pulldown mimics the pull-up pattern on a machine, making it ideal for building lat strength before progressing to bodyweight pull-ups or for adding volume after them.',
    steps: [
      'Sit at a lat pulldown machine and secure your thighs under the pad.',
      'Grip the bar wider than shoulder-width with an overhand grip.',
      'Lean back slightly, brace your core and pull the bar down to your upper chest.',
      'Squeeze your shoulder blades together at the bottom.',
      'Extend your arms slowly back to the start under control.'
    ],
    tips: [
      'Initiate the pull by depressing your shoulder blades, not by bending your elbows.',
      'Keep your torso relatively still — excessive leaning back turns it into a row.'
    ],
    mistakes: [
      'Pulling the bar behind the neck, which stresses the cervical spine.',
      'Using too much weight and swinging the torso to generate momentum.'
    ]
  },

  {
    id: 'seated-cable-row',
    name: 'Seated Cable Row',
    type: 'Back',
    equipment: 'Cable machine, close-grip handle',
    difficulty: 'Beginner',
    primaryMuscles: ['Upper back', 'Lats'],
    secondaryMuscles: ['Biceps', 'Rear shoulders'],
    image: 'images/exercises/seated-cable-row/start.webp',
    images: [
      'images/exercises/seated-cable-row/start.webp',
      'images/exercises/seated-cable-row/end.webp'
    ],
    description: 'The seated cable row builds mid-back thickness with constant cable tension, and the close-grip handle allows a full stretch at the front and a strong squeeze at the back.',
    steps: [
      'Sit on the cable row bench with feet on the platform and knees slightly bent.',
      'Reach forward and grip the handle, keeping your back straight.',
      'Row the handle toward your lower abdomen, pulling your elbows past your sides.',
      'Squeeze your shoulder blades together at the finish.',
      'Extend your arms slowly back to the start, allowing your shoulder blades to spread.'
    ],
    tips: [
      'Keep your torso upright throughout — do not rock back to assist the pull.',
      'Allow a full stretch at the front position to work the full range of motion.'
    ],
    mistakes: [
      'Rounding the lower back when reaching forward for the handle.',
      'Pulling with the biceps rather than initiating with the elbows and back.'
    ]
  },

  {
    id: 'dumbbell-single-arm-row',
    name: 'Single-arm Dumbbell Row',
    type: 'Back',
    equipment: 'Dumbbell, flat bench',
    difficulty: 'Beginner',
    primaryMuscles: ['Lats'],
    secondaryMuscles: ['Upper back', 'Biceps', 'Rear shoulders'],
    image: 'images/exercises/dumbbell-single-arm-row/start.webp',
    images: [
      'images/exercises/dumbbell-single-arm-row/start.webp',
      'images/exercises/dumbbell-single-arm-row/end.webp'
    ],
    description: 'The single-arm dumbbell row lets you train each side of the back independently, allowing a greater range of motion and helping to correct left-to-right imbalances.',
    steps: [
      'Place one hand and the same-side knee on a flat bench for support.',
      'Hold a dumbbell in your free hand, arm hanging straight down.',
      'Row the dumbbell up toward your hip, leading with your elbow.',
      'At the top, squeeze your lat and hold for a moment.',
      'Lower the dumbbell under control to full arm extension.'
    ],
    tips: [
      'Keep your spine neutral and parallel to the floor throughout.',
      'Focus on driving the elbow back rather than lifting the hand upward.'
    ],
    mistakes: [
      'Rotating the entire torso to swing the dumbbell up instead of using the back.',
      'Not fully extending the arm at the bottom, which reduces lat stretch.'
    ]
  },

  {
    id: 'chest-supported-dumbbell-row',
    name: 'Chest-Supported Dumbbell Row',
    type: 'Back',
    equipment: 'Dumbbells, incline bench',
    difficulty: 'Beginner',
    primaryMuscles: ['Upper back', 'Lats'],
    secondaryMuscles: ['Biceps', 'Traps'],
    image: 'images/exercises/chest-supported-dumbbell-row/start.webp',
    images: [
      'images/exercises/chest-supported-dumbbell-row/start.webp',
      'images/exercises/chest-supported-dumbbell-row/end.webp'
    ],
    description: 'The chest-supported dumbbell row trains the upper back and lats while the bench supports the torso.',
    steps: [
      'Set an incline bench and lie face-down with your chest supported.',
      'Hold a dumbbell in each hand with your arms hanging toward the floor.',
      'Row the dumbbells toward your hips, drawing your elbows back.',
      'Squeeze your shoulder blades together, then lower the weights slowly.'
    ],
    tips: [
      'Keep your chest in contact with the bench throughout the set.',
      'Use a controlled range and avoid shrugging at the top.'
    ],
    mistakes: [
      'Lifting your chest off the pad to create momentum.',
      'Pulling the weights too high and turning the movement into a shrug.'
    ]
  },

  {
    id: 'chest-supported-t-bar-row',
    name: 'Chest-Supported T-Bar Row',
    type: 'Back',
    equipment: 'Chest-supported T-bar row machine',
    difficulty: 'Intermediate',
    primaryMuscles: ['Upper back', 'Lats'],
    secondaryMuscles: ['Biceps', 'Rear shoulders', 'Traps'],
    image: 'images/exercises/chest-supported-t-bar-row/start.webp',
    images: [
      'images/exercises/chest-supported-t-bar-row/start.webp',
      'images/exercises/chest-supported-t-bar-row/end.webp'
    ],
    description: 'The chest-supported T-bar row builds mid-back strength using a guided rowing path and a supported torso.',
    steps: [
      'Set the machine pad so your chest rests comfortably against it.',
      'Place your feet on the platform and grip the handles.',
      'Pull the handles toward your torso while keeping your chest on the pad.',
      'Pause briefly, then extend your arms under control.'
    ],
    tips: [
      'Keep your neck neutral and let your shoulder blades move naturally.',
      'Select a load that allows a smooth pull without rocking.'
    ],
    mistakes: [
      'Lifting the chest off the pad to move a heavier load.',
      'Rushing the return and letting the shoulders drop forward abruptly.'
    ]
  },

  {
    id: 'back-extension',
    name: 'Back Extension',
    type: 'Back',
    equipment: 'Roman chair',
    difficulty: 'Beginner',
    primaryMuscles: ['Lower back', 'Glutes'],
    secondaryMuscles: ['Hamstrings', 'Abs'],
    image: 'images/exercises/back-extension/start.webp',
    images: [
      'images/exercises/back-extension/start.webp',
      'images/exercises/back-extension/end.webp'
    ],
    description: 'The back extension trains the muscles along the back of the torso and hips through a controlled hip hinge.',
    steps: [
      'Position your hips on the pad with your feet secured and torso angled down.',
      'Brace your abdomen and lower your torso by hinging at the hips.',
      'Raise your torso until it forms a straight line with your legs.',
      'Pause briefly, then lower to the starting position with control.'
    ],
    tips: [
      'Keep the motion smooth and stop at a neutral, straight body position.',
      'Begin with bodyweight before adding resistance.'
    ],
    mistakes: [
      'Hyperextending the lower back at the top.',
      'Rounding the back or bouncing through the bottom of the movement.'
    ]
  },

  // ── Legs (8 exercises) ───────────────────────────────────────

  {
    id: 'barbell-squat',
    name: 'Barbell Back Squat',
    type: 'Legs',
    equipment: 'Barbell, squat rack',
    difficulty: 'Intermediate',
    primaryMuscles: ['Quads', 'Glutes'],
    secondaryMuscles: ['Hamstrings', 'Lower back', 'Abs'],
    image: 'images/exercises/barbell-squat/start.webp',
    images: [
      'images/exercises/barbell-squat/start.webp',
      'images/exercises/barbell-squat/end.webp'
    ],
    description: 'The barbell back squat loads the entire lower body and core under heavy axial load, driving strength and muscle across the quads, glutes and hamstrings.',
    steps: [
      'Set the bar at upper-chest height in a squat rack and step under it across your upper traps.',
      'Unrack the bar and step back; feet shoulder-width apart, toes out 15–30°.',
      'Breathe in, brace your core and sit back and down, keeping your chest up.',
      'Descend until your thighs are at least parallel to the floor.',
      'Drive through your heels to stand back up, exhaling at the top.'
    ],
    tips: [
      'Keep your knees tracking over your toes throughout.',
      'Weightlifting shoes or a heel wedge help if ankle mobility limits your depth.'
    ],
    mistakes: [
      'Rounding the lower back at the bottom — stop at the depth where your spine stays neutral.',
      'Letting the knees cave inward, which stresses the ligaments.'
    ]
  },

  {
    id: 'romanian-deadlift',
    name: 'Romanian Deadlift',
    type: 'Legs',
    equipment: 'Barbell or dumbbells',
    difficulty: 'Intermediate',
    primaryMuscles: ['Hamstrings', 'Glutes'],
    secondaryMuscles: ['Lower back', 'Traps', 'Forearms'],
    image: 'images/exercises/romanian-deadlift/start.webp',
    images: [
      'images/exercises/romanian-deadlift/start.webp',
      'images/exercises/romanian-deadlift/end.webp'
    ],
    description: 'The Romanian deadlift trains the hamstrings and glutes through a hip hinge with a strong eccentric stretch, making it one of the best exercises for posterior-chain development.',
    steps: [
      'Stand holding a barbell at hip height with an overhand grip, feet hip-width apart.',
      'Push your hips back while lowering the bar along your legs, keeping your back flat.',
      'Lower until you feel a strong hamstring stretch — typically just below the knee.',
      'Drive your hips forward to return to standing, squeezing your glutes at the top.'
    ],
    tips: [
      'Keep the bar in contact with your legs throughout the entire movement.',
      'Think "hips back" rather than "back down" to maintain the hip hinge pattern.'
    ],
    mistakes: [
      'Rounding the lower back — maintain a neutral spine the entire way down.',
      'Bending the knees excessively, turning it into a conventional deadlift.'
    ]
  },

  {
    id: 'leg-press',
    name: 'Leg Press',
    type: 'Legs',
    equipment: '45° leg press machine',
    difficulty: 'Beginner',
    primaryMuscles: ['Quads', 'Glutes'],
    secondaryMuscles: ['Hamstrings', 'Calves'],
    image: 'images/exercises/leg-press/start.webp',
    images: [
      'images/exercises/leg-press/start.webp',
      'images/exercises/leg-press/end.webp'
    ],
    description: 'The leg press allows heavy lower-body loading with less spinal demand than the squat, making it useful for adding quad and glute volume or training around a lower-back limitation.',
    steps: [
      'Sit in the leg press machine with your back flat against the pad.',
      'Place your feet shoulder-width apart in the middle of the platform.',
      'Release the safety handles and lower the platform by bending your knees to 90°.',
      'Press the platform back up to near full extension without locking out your knees.',
      'Re-engage the safety handles after your final rep.'
    ],
    tips: [
      'Keep your lower back pressed firmly into the seat throughout.',
      'A higher foot position shifts emphasis to the glutes and hamstrings; lower targets the quads.'
    ],
    mistakes: [
      'Letting your lower back round off the seat at the bottom of the movement.',
      'Locking the knees out at the top, which removes tension and risks joint hyperextension.'
    ]
  },

  {
    id: 'walking-lunge',
    name: 'Walking Lunge',
    type: 'Legs',
    equipment: 'None, or dumbbells for added load',
    difficulty: 'Beginner',
    primaryMuscles: ['Quads', 'Glutes'],
    secondaryMuscles: ['Hamstrings', 'Calves', 'Abs'],
    image: 'images/exercises/walking-lunge/start.webp',
    images: [
      'images/exercises/walking-lunge/start.webp',
      'images/exercises/walking-lunge/end.webp'
    ],
    description: 'The walking lunge trains each leg independently through a full range of motion, building quad and glute strength while also challenging balance and hip stability.',
    steps: [
      'Stand tall with feet together and hands on your hips or holding dumbbells.',
      'Step forward with one foot and lower your back knee toward the floor.',
      'Stop when both knees are at roughly 90° and your back knee is just above the ground.',
      'Push through your front heel to bring your rear foot forward into the next step.',
      'Alternate legs for the target number of steps or distance.'
    ],
    tips: [
      'Keep your torso upright — do not lean forward over your front knee.',
      'Take a long enough stride so your front shin stays close to vertical.'
    ],
    mistakes: [
      'Letting the front knee track past the toes, which increases patellar stress.',
      'Dropping the back knee hard onto the floor instead of lowering with control.'
    ]
  },

  {
    id: 'leg-curl',
    name: 'Lying Leg Curl',
    type: 'Legs',
    equipment: 'Lying leg curl machine',
    difficulty: 'Beginner',
    primaryMuscles: ['Hamstrings'],
    secondaryMuscles: ['Calves'],
    image: 'images/exercises/leg-curl/start.webp',
    images: [
      'images/exercises/leg-curl/start.webp',
      'images/exercises/leg-curl/end.webp'
    ],
    description: 'The lying leg curl isolates the hamstrings through knee flexion, providing direct stimulus that compound movements like the squat cannot fully replicate.',
    steps: [
      'Lie face-down on the machine with the pad just below your calves.',
      'Grip the handles and brace your hips into the bench.',
      'Curl your heels toward your glutes as far as the machine allows.',
      'Squeeze the hamstrings at the top for a moment.',
      'Lower the weight slowly back to full extension.'
    ],
    tips: [
      'Point your toes slightly to increase hamstring activation at the top.',
      'Control the eccentric (lowering) phase — it is at least as important as the curl.'
    ],
    mistakes: [
      'Lifting your hips off the pad to get more range, which removes hamstring isolation.',
      'Letting the weight drop instead of controlling the return.'
    ]
  },

  {
    id: 'bulgarian-split-squat',
    name: 'Bulgarian Split Squat',
    type: 'Legs',
    equipment: 'Dumbbells, bench',
    difficulty: 'Intermediate',
    primaryMuscles: ['Quads', 'Glutes'],
    secondaryMuscles: ['Hamstrings', 'Abs'],
    image: 'images/exercises/bulgarian-split-squat/start.webp',
    images: [
      'images/exercises/bulgarian-split-squat/start.webp',
      'images/exercises/bulgarian-split-squat/end.webp'
    ],
    description: 'The Bulgarian split squat trains one leg at a time with the rear foot elevated, challenging lower-body strength and balance.',
    steps: [
      'Stand a stride in front of a bench and place the top of one foot behind you on it.',
      'Keep your torso upright and lower your hips by bending the front knee.',
      'Descend only as far as you can maintain balance and a comfortable position.',
      'Push through the front foot to return to standing, then switch sides.'
    ],
    tips: [
      'Use a stable support nearby while learning the movement.',
      'Keep most of your weight on the front foot.'
    ],
    mistakes: [
      'Placing the front foot too close to the bench, forcing the knee into an uncomfortable position.',
      'Bouncing at the bottom or losing balance between repetitions.'
    ]
  },

  {
    id: 'calf-raise',
    name: 'Calf Raise',
    type: 'Legs',
    equipment: 'Step or raised platform',
    difficulty: 'Beginner',
    primaryMuscles: ['Calves'],
    secondaryMuscles: [],
    image: 'images/exercises/calf-raise/start.webp',
    images: [
      'images/exercises/calf-raise/start.webp',
      'images/exercises/calf-raise/end.webp'
    ],
    description: 'The calf raise strengthens the calves through a controlled rise onto the balls of the feet.',
    steps: [
      'Stand with the balls of your feet on a step and hold a support for balance.',
      'Lower your heels until you feel a comfortable stretch.',
      'Press through the balls of your feet to rise as high as you can.',
      'Pause briefly at the top, then lower slowly.'
    ],
    tips: [
      'Use a steady tempo and full comfortable range of motion.',
      'Keep your knees softly extended rather than locked.'
    ],
    mistakes: [
      'Bouncing quickly through partial repetitions.',
      'Allowing your ankles to roll outward or inward.'
    ]
  },

  {
    id: 'bodyweight-hip-thrust',
    name: 'Bodyweight Hip Thrust',
    type: 'Legs',
    equipment: 'Bench',
    difficulty: 'Beginner',
    primaryMuscles: ['Glutes'],
    secondaryMuscles: ['Hamstrings', 'Abs'],
    image: 'images/exercises/bodyweight-hip-thrust/start.webp',
    images: [
      'images/exercises/bodyweight-hip-thrust/start.webp',
      'images/exercises/bodyweight-hip-thrust/end.webp'
    ],
    description: 'The bodyweight hip thrust targets the glutes by extending the hips from a supported upper-back position.',
    steps: [
      'Sit on the floor with your upper back against a stable bench and feet flat.',
      'Brace your abdomen and press through your feet to lift your hips.',
      'Finish when your torso and thighs form a straight line.',
      'Squeeze your glutes briefly, then lower your hips under control.'
    ],
    tips: [
      'Keep your chin slightly tucked and ribs down at the top.',
      'Adjust your foot position so your shins are close to vertical at the top.'
    ],
    mistakes: [
      'Arching the lower back to lift the hips higher than a straight-line position.',
      'Pushing mostly through the toes instead of the whole foot.'
    ]
  },

  // ── Shoulders (8 exercises) ──────────────────────────────────

  {
    id: 'overhead-press',
    name: 'Barbell Overhead Press',
    type: 'Shoulders',
    equipment: 'Barbell',
    difficulty: 'Intermediate',
    primaryMuscles: ['Front shoulders', 'Side shoulders'],
    secondaryMuscles: ['Triceps', 'Upper chest', 'Abs'],
    image: 'images/exercises/overhead-press/start.webp',
    images: [
      'images/exercises/overhead-press/start.webp',
      'images/exercises/overhead-press/end.webp'
    ],
    description: 'The overhead press is the primary measure of upper-body pressing strength, building the front and side deltoids and triceps through a full overhead range of motion.',
    steps: [
      'Hold the barbell at shoulder height with an overhand grip just outside shoulder-width.',
      'Stand with feet hip-width apart, core braced, glutes tight.',
      'Press the bar straight up, moving your head slightly back as the bar passes your face.',
      'Lock out your arms overhead, then lower the bar under control back to your shoulders.'
    ],
    tips: [
      'Keep your ribcage down — do not hyperextend your lower back to get the bar up.',
      'Squeeze your glutes throughout to prevent lower-back arching.'
    ],
    mistakes: [
      'Leaning back excessively, turning the press into an incline movement.',
      'Pressing the bar forward away from the body instead of vertically.'
    ]
  },

  {
    id: 'dumbbell-lateral-raise',
    name: 'Dumbbell Lateral Raise',
    type: 'Shoulders',
    equipment: 'Dumbbells',
    difficulty: 'Beginner',
    primaryMuscles: ['Side shoulders'],
    secondaryMuscles: ['Front shoulders', 'Traps'],
    image: 'images/exercises/dumbbell-lateral-raise/start.webp',
    images: [
      'images/exercises/dumbbell-lateral-raise/start.webp',
      'images/exercises/dumbbell-lateral-raise/end.webp'
    ],
    description: 'The lateral raise directly targets the side delts, which are largely responsible for shoulder width and are under-stimulated by most pressing exercises.',
    steps: [
      'Stand holding a dumbbell in each hand at your sides, palms facing in.',
      'With a soft bend in your elbows, raise both arms out to the sides.',
      'Lift until your arms are roughly parallel to the floor.',
      'Lower the dumbbells slowly back to your sides.'
    ],
    tips: [
      'Lead with your elbows, not your hands, to keep tension on the side delts.',
      'Use a light enough weight to control the movement — this is not a heavy exercise.'
    ],
    mistakes: [
      'Shrugging your traps to help raise the weights, which shifts load away from the delts.',
      'Swinging the torso or using momentum instead of a strict raise.'
    ]
  },

  {
    id: 'face-pull',
    name: 'Face Pull',
    type: 'Shoulders',
    equipment: 'Cable machine, rope attachment',
    difficulty: 'Beginner',
    primaryMuscles: ['Rear shoulders'],
    secondaryMuscles: ['Upper back', 'Traps'],
    image: 'images/exercises/face-pull/start.webp',
    images: [
      'images/exercises/face-pull/start.webp',
      'images/exercises/face-pull/end.webp'
    ],
    description: 'The face pull targets the rear deltoids and upper back, counterbalancing the pressing work in most programs and improving shoulder health and posture.',
    steps: [
      'Set the cable pulley at upper-chest height and attach a rope.',
      'Grip the rope with both hands, thumbs pointing toward you.',
      'Step back to put tension on the cable, feet shoulder-width apart.',
      'Pull the rope toward your face, separating your hands as you pull.',
      'Finish with your hands beside your ears and elbows flared out, then return slowly.'
    ],
    tips: [
      'Keep your elbows high throughout — at or above shoulder height.',
      'Use a light weight and focus on squeezing the rear delts at the finish.'
    ],
    mistakes: [
      'Pulling to the neck or chest instead of the face, which removes rear-delt engagement.',
      'Using heavy weight that causes you to lean back and turn it into a row.'
    ]
  },

  {
    id: 'arnold-press',
    name: 'Arnold Press',
    type: 'Shoulders',
    equipment: 'Dumbbells',
    difficulty: 'Intermediate',
    primaryMuscles: ['Front shoulders', 'Side shoulders'],
    secondaryMuscles: ['Rear shoulders', 'Triceps'],
    image: 'images/exercises/arnold-press/start.webp',
    images: [
      'images/exercises/arnold-press/start.webp',
      'images/exercises/arnold-press/end.webp'
    ],
    description: 'The Arnold press adds a rotation to the standard dumbbell press, hitting all three heads of the deltoid through a wider arc than a conventional press.',
    steps: [
      'Sit on a bench with back support, holding dumbbells in front of you at shoulder height, palms facing you.',
      'As you press the dumbbells up, rotate your palms outward.',
      'Finish with arms overhead and palms facing away from you.',
      'Reverse the rotation as you lower back to the start.'
    ],
    tips: [
      'The rotation should be smooth and continuous — do not pause mid-movement.',
      'Keep the movement controlled; going too heavy removes the benefit of the rotation.'
    ],
    mistakes: [
      'Rushing the rotation and losing the shoulder activation that makes this exercise distinctive.',
      'Flaring the elbows out too wide at the bottom, which stresses the shoulder joint.'
    ]
  },

  {
    id: 'upright-row',
    name: 'Upright Row',
    type: 'Shoulders',
    equipment: 'Barbell or dumbbells',
    difficulty: 'Intermediate',
    primaryMuscles: ['Side shoulders', 'Traps'],
    secondaryMuscles: ['Front shoulders', 'Biceps'],
    image: 'images/exercises/upright-row/start.webp',
    images: [
      'images/exercises/upright-row/start.webp',
      'images/exercises/upright-row/end.webp'
    ],
    description: 'The upright row builds the side deltoids and upper traps by pulling a barbell or dumbbells vertically from hip height to chin height.',
    steps: [
      'Stand holding a barbell with an overhand grip, hands about shoulder-width apart.',
      'Pull the bar straight up toward your chin, leading with your elbows.',
      'Raise until the bar is at upper-chest height and your elbows are level with or above your hands.',
      'Lower the bar under control back to the start.'
    ],
    tips: [
      'Keep the bar close to your body throughout the entire movement.',
      'A wider grip is more comfortable for the shoulder joint than a very narrow one.'
    ],
    mistakes: [
      'Using a very narrow grip, which can impinge the shoulder at the top.',
      'Pulling the bar above shoulder height, which puts the shoulder in a compromised position.'
    ]
  },

  {
    id: 'rear-delt-fly',
    name: 'Rear Delt Fly',
    type: 'Shoulders',
    equipment: 'Dumbbells',
    difficulty: 'Beginner',
    primaryMuscles: ['Rear shoulders'],
    secondaryMuscles: ['Upper back', 'Traps'],
    image: 'images/exercises/rear-delt-fly/start.webp',
    images: [
      'images/exercises/rear-delt-fly/start.webp',
      'images/exercises/rear-delt-fly/end.webp'
    ],
    description: 'The rear delt fly isolates the back of the shoulders with a controlled outward arm movement.',
    steps: [
      'Hold a light dumbbell in each hand and hinge forward with a neutral back.',
      'Let your arms hang below your shoulders with a slight bend in your elbows.',
      'Raise your arms out to the sides until they are near shoulder height.',
      'Lower the dumbbells slowly to the starting position.'
    ],
    tips: [
      'Lead with your elbows and keep the weight light enough to control.',
      'Keep your neck relaxed and torso steady.'
    ],
    mistakes: [
      'Swinging the torso to lift the dumbbells.',
      'Shrugging the shoulders instead of moving the arms outward.'
    ]
  },

  {
    id: 'cable-front-raise',
    name: 'Cable Front Raise',
    type: 'Shoulders',
    equipment: 'Cable machine, single handle',
    difficulty: 'Beginner',
    primaryMuscles: ['Front shoulders'],
    secondaryMuscles: ['Side shoulders'],
    image: 'images/exercises/cable-front-raise/start.webp',
    images: [
      'images/exercises/cable-front-raise/start.webp',
      'images/exercises/cable-front-raise/end.webp'
    ],
    description: 'The cable front raise trains the front shoulders with continuous tension as one arm lifts in front of the body.',
    steps: [
      'Attach a single handle to a low cable and stand facing away from the pulley.',
      'Hold the handle beside your thigh with a slight bend in your elbow.',
      'Raise your arm forward to about shoulder height without leaning back.',
      'Lower the handle slowly and complete the repetitions before switching arms.'
    ],
    tips: [
      'Use a light load and keep your torso still.',
      'Stop at shoulder height if raising higher feels uncomfortable.'
    ],
    mistakes: [
      'Using momentum or leaning backward to move the handle.',
      'Locking the elbow or lifting the arm beyond a comfortable range.'
    ]
  },

  {
    id: 'dumbbell-shoulder-press',
    name: 'Dumbbell Shoulder Press',
    type: 'Shoulders',
    equipment: 'Dumbbells, bench',
    difficulty: 'Intermediate',
    primaryMuscles: ['Front shoulders', 'Side shoulders'],
    secondaryMuscles: ['Triceps', 'Upper chest'],
    image: 'images/exercises/dumbbell-shoulder-press/start.webp',
    images: [
      'images/exercises/dumbbell-shoulder-press/start.webp',
      'images/exercises/dumbbell-shoulder-press/end.webp'
    ],
    description: 'The dumbbell shoulder press builds shoulder strength by pressing two independent weights overhead.',
    steps: [
      'Sit upright on a bench and hold the dumbbells at shoulder height.',
      'Brace your core and keep your wrists stacked over your elbows.',
      'Press both dumbbells overhead until your arms are nearly straight.',
      'Lower the weights slowly to shoulder height.'
    ],
    tips: [
      'Use a back-supported bench if it helps you maintain a stable torso.',
      'Choose a load that allows a smooth, pain-free range of motion.'
    ],
    mistakes: [
      'Arching the lower back to finish the press.',
      'Letting the dumbbells drift far forward or the wrists bend back.'
    ]
  },

  // ── Arms (8 exercises) ───────────────────────────────────────

  {
    id: 'barbell-curl',
    name: 'Barbell Curl',
    type: 'Arms',
    equipment: 'Barbell or EZ-curl bar',
    difficulty: 'Beginner',
    primaryMuscles: ['Biceps'],
    secondaryMuscles: ['Forearms'],
    image: 'images/exercises/barbell-curl/start.webp',
    images: [
      'images/exercises/barbell-curl/start.webp',
      'images/exercises/barbell-curl/end.webp'
    ],
    description: 'The barbell curl is the most direct bicep exercise, allowing heavier loading than dumbbell variations because both arms work simultaneously.',
    steps: [
      'Stand holding a barbell with an underhand grip, hands shoulder-width apart.',
      'Let the bar hang at arm\'s length in front of your thighs.',
      'Keep your upper arms pinned to your sides and curl the bar up toward your shoulders.',
      'Squeeze your biceps at the top, then lower the bar slowly back to the start.'
    ],
    tips: [
      'Avoid swinging your torso — if you need to rock back, the weight is too heavy.',
      'Full extension at the bottom maximises range of motion and bicep stretch.'
    ],
    mistakes: [
      'Using hip momentum to initiate the curl.',
      'Letting your elbows drift forward at the top, which removes tension from the biceps.'
    ]
  },

  {
    id: 'hammer-curl',
    name: 'Hammer Curl',
    type: 'Arms',
    equipment: 'Dumbbells',
    difficulty: 'Beginner',
    primaryMuscles: ['Biceps', 'Forearms'],
    secondaryMuscles: ['Front shoulders'],
    image: 'images/exercises/hammer-curl/start.webp',
    images: [
      'images/exercises/hammer-curl/start.webp',
      'images/exercises/hammer-curl/end.webp'
    ],
    description: 'The hammer curl uses a neutral (palms-in) grip to target the brachialis and brachioradialis alongside the biceps, building arm thickness that a standard curl misses.',
    steps: [
      'Stand holding a dumbbell in each hand with palms facing your sides.',
      'Keep your upper arms stationary and curl both dumbbells simultaneously.',
      'Raise until your thumbs are near your shoulders.',
      'Lower under control back to full extension.'
    ],
    tips: [
      'Keep your wrists neutral throughout — do not flex or extend them.',
      'Alternate arms if the simultaneous version feels awkward at heavier weights.'
    ],
    mistakes: [
      'Rotating the wrists into a supinated grip at the top, which turns it into a standard curl.',
      'Swinging the elbows forward to help lift the weight.'
    ]
  },

  {
    id: 'tricep-pushdown',
    name: 'Tricep Pushdown',
    type: 'Arms',
    equipment: 'Cable machine, bar or rope attachment',
    difficulty: 'Beginner',
    primaryMuscles: ['Triceps'],
    secondaryMuscles: ['Forearms'],
    image: 'images/exercises/tricep-pushdown/start.webp',
    images: [
      'images/exercises/tricep-pushdown/start.webp',
      'images/exercises/tricep-pushdown/end.webp'
    ],
    description: 'The tricep pushdown isolates all three heads of the tricep using cable tension, making it one of the most common and effective arm finishing exercises.',
    steps: [
      'Stand at a high cable pulley and grip a straight bar or rope with an overhand grip.',
      'Tuck your elbows to your sides and keep them there throughout.',
      'Push the attachment down until your arms are fully extended.',
      'Squeeze the triceps at the bottom, then return slowly to the start.'
    ],
    tips: [
      'Keep your elbows locked in position at your sides — they should not move.',
      'A rope allows your wrists to rotate outward at the bottom for a stronger contraction.'
    ],
    mistakes: [
      'Leaning forward and using body weight to push the cable down.',
      'Letting the elbows flare out, which turns it into a compound push movement.'
    ]
  },

  {
    id: 'skull-crusher',
    name: 'Skull Crusher',
    type: 'Arms',
    equipment: 'EZ-curl bar or dumbbells, flat bench',
    difficulty: 'Intermediate',
    primaryMuscles: ['Triceps'],
    secondaryMuscles: [],
    image: 'images/exercises/skull-crusher/start.webp',
    images: [
      'images/exercises/skull-crusher/start.webp',
      'images/exercises/skull-crusher/end.webp'
    ],
    description: 'The skull crusher trains the triceps through elbow extension from a lying position, allowing a large range of motion and heavy loading for upper-arm mass.',
    steps: [
      'Lie on a flat bench holding an EZ-curl bar above your chest, arms straight.',
      'Keep your upper arms vertical and lower the bar toward your forehead by bending your elbows.',
      'Stop just before the bar reaches your forehead, then extend your arms back to the start.',
      'Keep your upper arms stationary throughout.'
    ],
    tips: [
      'An EZ-curl bar is easier on the wrists than a straight bar for most people.',
      'Lower the bar toward your forehead, not behind your head, to keep tension on the triceps.'
    ],
    mistakes: [
      'Letting your elbows flare out wide as you lower the bar.',
      'Moving your upper arms instead of only bending and extending at the elbow.'
    ]
  },

  {
    id: 'concentration-curl',
    name: 'Concentration Curl',
    type: 'Arms',
    equipment: 'Dumbbell',
    difficulty: 'Beginner',
    primaryMuscles: ['Biceps'],
    secondaryMuscles: [],
    image: 'images/exercises/concentration-curl/start.webp',
    images: [
      'images/exercises/concentration-curl/start.webp',
      'images/exercises/concentration-curl/end.webp'
    ],
    description: 'The concentration curl isolates the bicep by bracing the elbow against the inner thigh, eliminating body swing and maximising the peak contraction.',
    steps: [
      'Sit on a bench with feet wider than shoulder-width, leaning slightly forward.',
      'Hold a dumbbell in one hand and brace the back of your upper arm against your inner thigh.',
      'Curl the dumbbell up toward your shoulder.',
      'Squeeze your bicep hard at the top, then lower under control.',
      'Complete all reps on one arm before switching.'
    ],
    tips: [
      'Turn your wrist slightly outward at the top for a stronger bicep peak contraction.',
      'Go slow — the value of this exercise comes from the isolation, not the weight used.'
    ],
    mistakes: [
      'Moving the elbow off the thigh to help lift heavier weight, which defeats the purpose.',
      'Using a weight so heavy that you cannot control the full range of motion.'
    ]
  },

  {
    id: 'alternating-dumbbell-curl',
    name: 'Alternating Dumbbell Curl',
    type: 'Arms',
    equipment: 'Dumbbells',
    difficulty: 'Beginner',
    primaryMuscles: ['Biceps'],
    secondaryMuscles: ['Forearms'],
    image: 'images/exercises/alternating-dumbbell-curl/start.webp',
    images: [
      'images/exercises/alternating-dumbbell-curl/start.webp',
      'images/exercises/alternating-dumbbell-curl/end.webp'
    ],
    description: 'The alternating dumbbell curl trains one bicep at a time and allows each arm to move independently.',
    steps: [
      'Stand tall with a dumbbell in each hand and your palms facing inward.',
      'Keep one upper arm close to your side and curl that dumbbell toward your shoulder.',
      'Turn your palm upward as you curl, then lower the weight slowly.',
      'Repeat with the other arm, alternating sides.'
    ],
    tips: [
      'Keep your torso still and use a comfortable, controlled range.',
      'Let your wrist rotate naturally rather than forcing it.'
    ],
    mistakes: [
      'Swinging your body to lift the dumbbells.',
      'Allowing your elbows to drift forward throughout the curl.'
    ]
  },

  {
    id: 'cable-curl',
    name: 'Cable Curl',
    type: 'Arms',
    equipment: 'Cable machine, handle or bar',
    difficulty: 'Beginner',
    primaryMuscles: ['Biceps'],
    secondaryMuscles: ['Forearms'],
    image: 'images/exercises/cable-curl/start.webp',
    images: [
      'images/exercises/cable-curl/start.webp',
      'images/exercises/cable-curl/end.webp'
    ],
    description: 'The cable curl trains the biceps while the cable keeps resistance present through the movement.',
    steps: [
      'Attach a handle or bar to a low pulley and stand facing the machine.',
      'Grip the attachment with your arms extended and elbows close to your sides.',
      'Curl the attachment toward your shoulders without moving your upper arms.',
      'Lower it slowly until your elbows are nearly straight.'
    ],
    tips: [
      'Stand with a stable stance and keep your wrists comfortable.',
      'Use a load that lets you control the full repetition.'
    ],
    mistakes: [
      'Leaning back or using hip movement to pull the weight.',
      'Letting your elbows travel forward as the attachment rises.'
    ]
  },

  {
    id: 'cable-overhead-triceps-extension',
    name: 'Cable Overhead Triceps Extension',
    type: 'Arms',
    equipment: 'Cable machine, rope attachment',
    difficulty: 'Beginner',
    primaryMuscles: ['Triceps'],
    secondaryMuscles: [],
    image: 'images/exercises/cable-overhead-triceps-extension/start.webp',
    images: [
      'images/exercises/cable-overhead-triceps-extension/start.webp',
      'images/exercises/cable-overhead-triceps-extension/end.webp'
    ],
    description: 'The cable overhead triceps extension trains the triceps as you extend your elbows from an overhead position.',
    steps: [
      'Attach a rope to a low pulley and face away from the machine.',
      'Hold the rope behind your head with your elbows bent and pointed forward.',
      'Extend your elbows until your arms are nearly straight overhead.',
      'Bend your elbows slowly to return to the starting position.'
    ],
    tips: [
      'Keep your upper arms steady and brace your abdomen.',
      'Use a comfortable range and avoid forcing the stretch.'
    ],
    mistakes: [
      'Arching your back to move the rope.',
      'Allowing your elbows to flare widely or your upper arms to swing.'
    ]
  },

  // ── Core (8 exercises) ───────────────────────────────────────

  {
    id: 'plank',
    name: 'Plank',
    type: 'Core',
    equipment: 'None',
    difficulty: 'Beginner',
    primaryMuscles: ['Abs'],
    secondaryMuscles: ['Glutes', 'Front shoulders', 'Lower back'],
    image: 'images/exercises/plank/hold.webp',
    images: [
      'images/exercises/plank/hold.webp'
    ],
    description: 'The plank is a static hold that builds endurance in the entire core, training it as a stabiliser — the same role it plays during heavy compound lifts.',
    steps: [
      'Begin face-down, propped on your forearms with elbows directly under your shoulders.',
      'Rise onto your toes so your body forms a straight line from head to heels.',
      'Brace your abs as if bracing for a punch; squeeze your glutes.',
      'Hold the position, breathing steadily, for the target duration.',
      'Lower back down with control.'
    ],
    tips: [
      'Quality beats duration — a 20-second perfect plank beats a 60-second sagging one.',
      'Push your elbows into the floor to increase upper-body engagement.'
    ],
    mistakes: [
      'Letting the hips sag — the most common fault, putting strain on the lower back.',
      'Holding your breath, which elevates blood pressure unnecessarily.'
    ]
  },

  {
    id: 'cable-crunch',
    name: 'Cable Crunch',
    type: 'Core',
    equipment: 'Cable machine, rope attachment',
    difficulty: 'Beginner',
    primaryMuscles: ['Abs'],
    secondaryMuscles: ['Obliques'],
    image: 'images/exercises/cable-crunch/start.webp',
    images: [
      'images/exercises/cable-crunch/start.webp',
      'images/exercises/cable-crunch/end.webp'
    ],
    description: 'The cable crunch allows progressive overload on the abs by using a weighted cable, making it one of the most effective exercises for building ab strength and size.',
    steps: [
      'Kneel in front of a high cable pulley and grip the rope behind your head.',
      'Start with your torso upright and hips pushed back.',
      'Crunch your ribcage down toward your pelvis, rounding your upper back.',
      'Hold the contracted position briefly, then return slowly to the start.',
      'Keep your hips stationary throughout — movement comes only from the spine.'
    ],
    tips: [
      'Think about bringing your elbows to your thighs, not pulling the rope down.',
      'Keep your hips back and stationary to isolate the abs rather than the hip flexors.'
    ],
    mistakes: [
      'Hinging at the hips instead of flexing the spine, which trains hip flexors not abs.',
      'Using too much weight, which causes you to lose control of the movement.'
    ]
  },

  {
    id: 'hanging-leg-raise',
    name: 'Hanging Leg Raise',
    type: 'Core',
    equipment: 'Pull-up bar',
    difficulty: 'Intermediate',
    primaryMuscles: ['Abs', 'Hip flexors'],
    secondaryMuscles: ['Obliques', 'Forearms'],
    image: 'images/exercises/hanging-leg-raise/start.webp',
    images: [
      'images/exercises/hanging-leg-raise/start.webp',
      'images/exercises/hanging-leg-raise/end.webp'
    ],
    description: 'The hanging leg raise trains the lower abs and hip flexors through a full range of motion with the added challenge of body stability while hanging.',
    steps: [
      'Hang from a pull-up bar with an overhand grip, arms straight.',
      'Brace your core and raise your legs by flexing at the hips.',
      'Lift until your legs are parallel to the floor, or higher if you can keep your lower back flat.',
      'Lower your legs slowly under control back to the hanging position.'
    ],
    tips: [
      'Avoid swinging — if you swing, pause at the bottom to stabilise before the next rep.',
      'Bend your knees to make the movement easier, or keep legs straight for more challenge.'
    ],
    mistakes: [
      'Using momentum to swing the legs up instead of using the abs.',
      'Letting the lower back round excessively at the top of the movement.'
    ]
  },

  {
    id: 'russian-twist',
    name: 'Russian Twist',
    type: 'Core',
    equipment: 'None, or a weight plate / medicine ball',
    difficulty: 'Beginner',
    primaryMuscles: ['Obliques'],
    secondaryMuscles: ['Abs'],
    image: 'images/exercises/russian-twist/start.webp',
    images: [
      'images/exercises/russian-twist/start.webp',
      'images/exercises/russian-twist/end.webp'
    ],
    description: 'The Russian twist trains the obliques through rotation, strengthening the muscles responsible for twisting movements in sport and daily life.',
    steps: [
      'Sit on the floor with knees bent and feet flat, leaning back slightly so your torso is at about 45°.',
      'Hold your hands together or grip a weight in front of your chest.',
      'Rotate your torso to the right as far as comfortable, then immediately to the left.',
      'Each rotation to one side counts as one rep.',
      'Keep your feet on the floor or raise them for more difficulty.'
    ],
    tips: [
      'The rotation should come from your spine, not just your arms sweeping side to side.',
      'Move with control — slow rotations are more effective than fast swinging.'
    ],
    mistakes: [
      'Rounding the lower back — maintain a straight spine throughout.',
      'Moving only the arms without actually rotating the torso.'
    ]
  },

  {
    id: 'ab-wheel-rollout',
    name: 'Ab Wheel Rollout',
    type: 'Core',
    equipment: 'Ab wheel',
    difficulty: 'Advanced',
    primaryMuscles: ['Abs'],
    secondaryMuscles: ['Lower back', 'Front shoulders', 'Triceps'],
    image: 'images/exercises/ab-wheel-rollout/start.webp',
    images: [
      'images/exercises/ab-wheel-rollout/start.webp',
      'images/exercises/ab-wheel-rollout/end.webp'
    ],
    description: 'The ab wheel rollout is one of the hardest core exercises, requiring the abs to resist spinal extension under load through a long lever arm.',
    steps: [
      'Kneel on the floor holding the ab wheel with both hands directly below your shoulders.',
      'Brace your core hard and roll the wheel forward, extending your arms and body toward the floor.',
      'Go as far as you can while keeping your lower back flat — do not let it hyperextend.',
      'Contract your abs to pull the wheel back toward your knees.'
    ],
    tips: [
      'Start with short roll-outs until you build enough ab strength to control the full range.',
      'Think of it as a moving plank — the same bracing rules apply throughout.'
    ],
    mistakes: [
      'Letting the lower back sag and hyperextend at the bottom of the rollout.',
      'Using your hip flexors to pull back instead of your abs.'
    ]
  },

  {
    id: 'bicycle-crunch',
    name: 'Bicycle Crunch',
    type: 'Core',
    equipment: 'None',
    difficulty: 'Beginner',
    primaryMuscles: ['Abs', 'Obliques'],
    secondaryMuscles: ['Hip flexors'],
    image: 'images/exercises/bicycle-crunch/start.webp',
    images: [
      'images/exercises/bicycle-crunch/start.webp',
      'images/exercises/bicycle-crunch/end.webp'
    ],
    description: 'The bicycle crunch combines trunk rotation with alternating knee movement to train the abs and obliques.',
    steps: [
      'Lie on your back with your knees bent and hands lightly supporting your head.',
      'Lift your shoulders slightly and bring one knee toward your torso.',
      'Rotate gently so the opposite shoulder moves toward that knee.',
      'Switch sides in a controlled alternating rhythm.'
    ],
    tips: [
      'Keep your lower back comfortably supported and move at a steady pace.',
      'Focus on rotating your torso rather than pulling on your head.'
    ],
    mistakes: [
      'Yanking the neck forward with the hands.',
      'Rushing through the repetitions with uncontrolled leg movement.'
    ]
  },

  {
    id: 'dead-bug',
    name: 'Dead Bug',
    type: 'Core',
    equipment: 'None',
    difficulty: 'Beginner',
    primaryMuscles: ['Abs'],
    secondaryMuscles: ['Obliques'],
    image: 'images/exercises/dead-bug/start.webp',
    images: [
      'images/exercises/dead-bug/start.webp',
      'images/exercises/dead-bug/end.webp'
    ],
    description: 'The dead bug trains the core to resist movement while the arms and legs move in opposite directions.',
    steps: [
      'Lie on your back with your arms pointed upward and knees bent over your hips.',
      'Brace your abdomen and keep your lower back gently against the floor.',
      'Slowly extend one arm overhead and the opposite leg away from your body.',
      'Return to the starting position and alternate sides.'
    ],
    tips: [
      'Move slowly and shorten the reach if your back starts to lift.',
      'Keep breathing steadily while maintaining abdominal tension.'
    ],
    mistakes: [
      'Arching the lower back as the leg extends.',
      'Moving too quickly to maintain control.'
    ]
  },

  {
    id: 'cable-woodchopper',
    name: 'Cable Woodchopper',
    type: 'Core',
    equipment: 'Cable machine, single handle',
    difficulty: 'Intermediate',
    primaryMuscles: ['Obliques'],
    secondaryMuscles: ['Abs', 'Front shoulders'],
    image: 'images/exercises/cable-woodchopper/start.webp',
    images: [
      'images/exercises/cable-woodchopper/start.webp',
      'images/exercises/cable-woodchopper/end.webp'
    ],
    description: 'The cable woodchopper trains the obliques with a controlled diagonal pull across the body.',
    steps: [
      'Set a cable pulley near shoulder height and stand sideways to the machine.',
      'Hold the handle with both hands and brace your torso.',
      'Pull the handle diagonally across your body while rotating your torso comfortably.',
      'Return slowly along the same path, then complete the other side.'
    ],
    tips: [
      'Keep your arms mostly straight and let your torso do the rotation.',
      'Use a light load until the movement feels controlled.'
    ],
    mistakes: [
      'Twisting abruptly or using momentum to move the cable.',
      'Letting your hips and knees collapse inward during the turn.'
    ]
  },

  // ── Cardio (8 exercises) ─────────────────────────────────────

  {
    id: 'rowing-machine',
    name: 'Rowing Machine',
    type: 'Cardio',
    equipment: 'Rowing ergometer',
    difficulty: 'Beginner',
    primaryMuscles: ['Full body'],
    secondaryMuscles: ['Lats', 'Quads', 'Abs'],
    image: 'images/exercises/rowing-machine/start.webp',
    images: [
      'images/exercises/rowing-machine/start.webp',
      'images/exercises/rowing-machine/end.webp'
    ],
    description: 'The rowing ergometer is a full-body, low-impact cardio tool that works the legs, back and arms in a single coordinated stroke pattern.',
    steps: [
      'Sit with feet strapped in and shins vertical — this is the catch.',
      'Push through your legs first to drive the seat back.',
      'As your legs near full extension, lean back slightly and pull the handle to your lower ribcage.',
      'Reverse the sequence to return: arms extend, body hinges forward, then legs bend.',
      'Maintain a steady rhythm for the target time or distance.'
    ],
    tips: [
      'The drive sequence is legs → body → arms; the return is arms → body → legs.',
      'A stroke rate of 20–24 spm (strokes per minute) is a good steady-state pace.'
    ],
    mistakes: [
      'Pulling with the arms before the legs have driven back ("shooting the slide").',
      'Rounding the lower back at the catch — keep a neutral spine throughout.'
    ]
  },

  {
    id: 'cycling',
    name: 'Stationary Bike',
    type: 'Cardio',
    equipment: 'Stationary bike or spin bike',
    difficulty: 'Beginner',
    primaryMuscles: ['Quads', 'Glutes'],
    secondaryMuscles: ['Hamstrings', 'Calves'],
    image: 'images/exercises/cycling/hold.webp',
    images: [
      'images/exercises/cycling/hold.webp'
    ],
    description: 'Stationary cycling is a low-impact cardio option that trains the lower body and cardiovascular system with minimal joint stress, suitable for all fitness levels.',
    steps: [
      'Adjust the seat so your knee has a slight bend at the bottom of the pedal stroke.',
      'Set the resistance to a level that challenges you without causing you to rock your hips.',
      'Pedal at a smooth cadence (80–100 rpm is a common target for steady-state work).',
      'Keep your upper body relaxed and your core lightly braced.',
      'Maintain the target effort level for the planned duration.'
    ],
    tips: [
      'For steady-state cardio, aim for 60–70% of your max heart rate and hold it.',
      'For interval work, alternate between 20–40 seconds all-out and 60–90 seconds easy.'
    ],
    mistakes: [
      'Setting resistance too low and spinning with no real effort — keep enough load to feel it.',
      'Hunching over the bars and putting weight on your wrists instead of your legs.'
    ]
  },

  {
    id: 'jump-rope',
    name: 'Jump Rope',
    type: 'Cardio',
    equipment: 'Jump rope',
    difficulty: 'Beginner',
    primaryMuscles: ['Full body'],
    secondaryMuscles: ['Calves', 'Abs', 'Front shoulders'],
    image: 'images/exercises/jump-rope/start.webp',
    images: [
      'images/exercises/jump-rope/start.webp',
      'images/exercises/jump-rope/end.webp'
    ],
    description: 'Jump rope is an efficient, portable cardio exercise that improves cardiovascular fitness, coordination and calf strength in a compact space.',
    steps: [
      'Hold one handle in each hand with the rope behind you.',
      'Swing the rope overhead and jump as it reaches your feet, landing softly on the balls of your feet.',
      'Keep jumps small — just enough clearance for the rope.',
      'Maintain a steady rhythm for the planned duration or rep count.'
    ],
    tips: [
      'Keep your elbows close to your sides and rotate the rope from your wrists, not your arms.',
      'Start with 30-second bouts and rest as needed; build up total time over weeks.'
    ],
    mistakes: [
      'Jumping too high, which wastes energy and tires you out quickly.',
      'Looking down at your feet instead of straight ahead, which throws off timing.'
    ]
  },

  {
    id: 'treadmill-intervals',
    name: 'Treadmill Intervals',
    type: 'Cardio',
    equipment: 'Treadmill',
    difficulty: 'Intermediate',
    primaryMuscles: ['Full body'],
    secondaryMuscles: ['Quads', 'Glutes', 'Hamstrings', 'Calves'],
    image: 'images/exercises/treadmill-intervals/hold.webp',
    images: [
      'images/exercises/treadmill-intervals/hold.webp'
    ],
    description: 'Treadmill interval training alternates between high-intensity running and active recovery, delivering greater cardiovascular adaptations in less time than steady-state running.',
    steps: [
      'Warm up with 3–5 minutes of brisk walking or easy jogging.',
      'Increase speed to a hard effort (roughly 80–90% max heart rate) for 20–40 seconds.',
      'Reduce to a slow jog or walk for 60–90 seconds to recover.',
      'Repeat the work-rest cycle for 6–10 rounds.',
      'Cool down with 3–5 minutes of easy walking.'
    ],
    tips: [
      'The "hard" interval should feel like you could not hold a conversation.',
      'Adjust the work-to-rest ratio as your fitness improves, e.g. 30/60 → 40/60 → 40/45.'
    ],
    mistakes: [
      'Skipping the warm-up and jumping straight into hard intervals, which raises injury risk.',
      'Holding the treadmill handrails, which reduces calorie burn and throws off running mechanics.'
    ]
  },

  {
    id: 'stair-climber',
    name: 'Stair Climber',
    type: 'Cardio',
    equipment: 'Stair climber machine',
    difficulty: 'Beginner',
    primaryMuscles: ['Glutes', 'Quads'],
    secondaryMuscles: ['Hamstrings', 'Calves', 'Abs'],
    image: 'images/exercises/stair-climber/hold.webp',
    images: [
      'images/exercises/stair-climber/hold.webp'
    ],
    description: 'The stair climber delivers a low-impact cardiovascular workout with a strong emphasis on the glutes and quads, burning a high number of calories relative to the effort level.',
    steps: [
      'Step onto the machine and set your desired speed.',
      'Place your feet fully on each step — do not stand on your toes.',
      'Keep your torso upright with a slight forward lean from the hips.',
      'Push through each step with your whole foot, driving effort from the glutes.',
      'Maintain the pace for the planned duration.'
    ],
    tips: [
      'Start at a moderate speed you can maintain for the full session before increasing.',
      'Lightly touch the handrails for balance only — do not lean your body weight onto them.'
    ],
    mistakes: [
      'Resting your body weight on the handrails, which dramatically reduces the workout intensity.',
      'Taking very short, rapid steps instead of full steps, which shifts effort away from the glutes.'
    ]
  },

  {
    id: 'air-bike',
    name: 'Air Bike',
    type: 'Cardio',
    equipment: 'Air bike',
    difficulty: 'Intermediate',
    primaryMuscles: ['Full body'],
    secondaryMuscles: ['Quads', 'Glutes', 'Chest', 'Lats'],
    image: 'images/exercises/air-bike/hold.webp',
    images: [
      'images/exercises/air-bike/hold.webp'
    ],
    description: 'The air bike combines pedaling with moving handles for a full-body cardio session that can be performed steadily or in intervals.',
    steps: [
      'Adjust the seat so your knee remains slightly bent at the farthest pedal position.',
      'Sit tall, grip the handles and begin pedaling at an easy pace.',
      'Push and pull the handles in rhythm with your legs.',
      'Increase effort gradually and maintain your planned pace or interval.'
    ],
    tips: [
      'Start with a short warm-up and build intensity gradually.',
      'Keep a steady grip and avoid locking your elbows.'
    ],
    mistakes: [
      'Setting the seat too far away and overreaching at the pedals.',
      'Starting at maximum effort before settling into a controlled rhythm.'
    ]
  },

  {
    id: 'elliptical',
    name: 'Elliptical',
    type: 'Cardio',
    equipment: 'Elliptical machine',
    difficulty: 'Beginner',
    primaryMuscles: ['Quads', 'Glutes'],
    secondaryMuscles: ['Hamstrings', 'Calves', 'Front shoulders', 'Lats'],
    image: 'images/exercises/elliptical/start.webp',
    images: [
      'images/exercises/elliptical/start.webp',
      'images/exercises/elliptical/end.webp'
    ],
    description: 'The elliptical provides low-impact cardio using a smooth stepping motion and, on many machines, moving handles.',
    steps: [
      'Step onto the pedals and hold the stationary or moving handles.',
      'Begin with an easy pace and a comfortable resistance setting.',
      'Stand upright and move the pedals through a smooth, continuous path.',
      'Maintain your chosen effort, then reduce pace for a gradual cool-down.'
    ],
    tips: [
      'Keep your feet flat on the pedals and shoulders relaxed.',
      'Use the moving handles only if you can maintain a steady posture.'
    ],
    mistakes: [
      'Leaning heavily on the handles instead of supporting your own posture.',
      'Using a resistance or pace that prevents smooth movement.'
    ]
  },

  {
    id: 'jumping-jacks',
    name: 'Jumping Jacks',
    type: 'Cardio',
    equipment: 'None',
    difficulty: 'Beginner',
    primaryMuscles: ['Full body'],
    secondaryMuscles: ['Calves', 'Quads', 'Front shoulders'],
    image: 'images/exercises/jumping-jacks/start.webp',
    images: [
      'images/exercises/jumping-jacks/start.webp',
      'images/exercises/jumping-jacks/end.webp'
    ],
    description: 'Jumping jacks are a simple rhythmic movement that raises activity while coordinating the arms and legs.',
    steps: [
      'Stand upright with your feet together and arms at your sides.',
      'Jump your feet apart as you raise your arms overhead.',
      'Jump back to the starting position and bring your arms down.',
      'Repeat at a pace you can maintain with quiet, controlled landings.'
    ],
    tips: [
      'Use a step-out version instead of jumping for a lower-impact option.',
      'Keep your knees soft as you land.'
    ],
    mistakes: [
      'Landing stiffly with locked knees.',
      'Rushing the movement until the steps become uncontrolled.'
    ]
  },

  // ── Other (8 exercises) ──────────────────────────────────────

  {
    id: 'farmers-carry',
    name: "Farmer's Carry",
    type: 'Other',
    equipment: 'Dumbbells, kettlebells, or trap bar',
    difficulty: 'Beginner',
    primaryMuscles: ['Forearms', 'Traps'],
    secondaryMuscles: ['Abs', 'Glutes', 'Front shoulders'],
    image: 'images/exercises/farmers-carry/start.webp',
    images: [
      'images/exercises/farmers-carry/start.webp',
      'images/exercises/farmers-carry/end.webp'
    ],
    description: "The farmer's carry builds grip strength, trap size and core stability by walking a set distance or time while holding heavy implements at your sides.",
    steps: [
      'Stand between two equal-weight implements and hinge to pick them up.',
      'Stand tall with shoulders back and down, arms straight.',
      'Walk forward at a steady pace, taking short controlled steps.',
      'Keep your torso upright and core braced throughout.',
      'Hinge at the hips to set the weights down with control at the end.'
    ],
    tips: [
      'Heavier and shorter carries build grip and trap strength; lighter and longer builds work capacity.',
      'Keep your chin level — looking down causes you to hunch forward.'
    ],
    mistakes: [
      'Leaning to one side when implements are unequal — always use matched weights.',
      'Dropping the weights from standing height instead of lowering them under control.'
    ]
  },

  {
    id: 'kettlebell-swing',
    name: 'Kettlebell Swing',
    type: 'Other',
    equipment: 'Kettlebell',
    difficulty: 'Intermediate',
    primaryMuscles: ['Glutes', 'Hamstrings'],
    secondaryMuscles: ['Lower back', 'Abs', 'Front shoulders'],
    image: 'images/exercises/kettlebell-swing/start.webp',
    images: [
      'images/exercises/kettlebell-swing/start.webp',
      'images/exercises/kettlebell-swing/end.webp'
    ],
    description: 'The kettlebell swing is an explosive hip-hinge movement that trains the posterior chain and cardiovascular system simultaneously, making it one of the most efficient full-body exercises.',
    steps: [
      'Stand with feet shoulder-width apart, kettlebell on the floor just in front of you.',
      'Hinge at the hips to grip the handle and hike the kettlebell back between your legs.',
      'Explosively drive your hips forward to swing the kettlebell up to chest height.',
      'Let the kettlebell fall and hike it back between your legs to start the next rep.',
      'Keep your back flat and your arms relaxed throughout — power comes from the hips.'
    ],
    tips: [
      'Think "hips hinge" not "squat" — the knees bend only slightly during the hip hinge.',
      'Squeeze your glutes hard at the top of the swing to protect the lower back.'
    ],
    mistakes: [
      'Squatting down to meet the kettlebell instead of hinging at the hip.',
      'Using the arms to lift the kettlebell rather than projecting it with hip drive.'
    ]
  },

  {
    id: 'burpee',
    name: 'Burpee',
    type: 'Other',
    equipment: 'None',
    difficulty: 'Intermediate',
    primaryMuscles: ['Full body'],
    secondaryMuscles: ['Chest', 'Quads', 'Abs', 'Front shoulders'],
    image: 'images/exercises/burpee/start.webp',
    images: [
      'images/exercises/burpee/start.webp',
      'images/exercises/burpee/mid.webp',
      'images/exercises/burpee/end.webp'
    ],
    description: 'The burpee combines a squat, plank, push-up and jump into one continuous movement, making it an extremely effective conditioning exercise with no equipment required.',
    steps: [
      'Stand with feet shoulder-width apart.',
      'Squat down and place your hands on the floor just outside your feet.',
      'Jump or step your feet back into a high plank position.',
      'Perform one push-up.',
      'Jump or step your feet back to your hands, then explode upward into a jump, reaching your arms overhead.'
    ],
    tips: [
      'Scale the difficulty by stepping in and out instead of jumping, or removing the push-up.',
      'Focus on a consistent pace rather than going all-out from rep one.'
    ],
    mistakes: [
      'Landing the jump with straight legs — keep a slight knee bend to absorb the impact.',
      'Sagging the hips in the plank portion of the movement.'
    ]
  },

  {
    id: 'turkish-get-up',
    name: 'Turkish Get-up',
    type: 'Other',
    equipment: 'Kettlebell or dumbbell',
    difficulty: 'Advanced',
    primaryMuscles: ['Full body'],
    secondaryMuscles: ['Front shoulders', 'Abs', 'Glutes', 'Quads'],
    image: 'images/exercises/turkish-get-up/start.webp',
    images: [
      'images/exercises/turkish-get-up/start.webp',
      'images/exercises/turkish-get-up/mid.webp',
      'images/exercises/turkish-get-up/end.webp'
    ],
    description: 'The Turkish get-up is a slow, deliberate movement that takes you from lying to standing while holding a weight overhead, training shoulder stability, core strength and total-body coordination.',
    steps: [
      'Lie on your back holding a kettlebell above your right shoulder, right knee bent, left arm out to the side.',
      'Roll onto your left elbow, then press up onto your left hand while keeping the kettlebell locked overhead.',
      'Bridge your hips up and sweep your left leg back into a kneeling position.',
      'From the kneeling position, stand up tall.',
      'Reverse every step back down to the floor under control.',
      'Complete all reps on one side before switching.'
    ],
    tips: [
      'Learn each of the six steps without weight before adding a kettlebell.',
      'Keep your eyes on the kettlebell throughout to help maintain a stable shoulder.'
    ],
    mistakes: [
      'Rushing through the steps — this is a controlled, technical movement, not a fast one.',
      'Letting the shoulder of the working arm shrug upward instead of staying packed down.'
    ]
  },

  {
    id: 'mountain-climber',
    name: 'Mountain Climber',
    type: 'Other',
    equipment: 'None',
    difficulty: 'Beginner',
    primaryMuscles: ['Abs', 'Hip flexors'],
    secondaryMuscles: ['Front shoulders', 'Chest', 'Quads'],
    image: 'images/exercises/mountain-climber/start.webp',
    images: [
      'images/exercises/mountain-climber/start.webp',
      'images/exercises/mountain-climber/end.webp'
    ],
    description: 'Mountain climbers combine a plank hold with alternating knee drives, training the core and hip flexors while also elevating the heart rate for a conditioning effect.',
    steps: [
      'Start in a high plank with hands directly below your shoulders and body in a straight line.',
      'Drive your right knee toward your chest, keeping your hips level.',
      'Return your right foot to the start and immediately drive your left knee in.',
      'Alternate legs at a controlled pace for the target reps or time.'
    ],
    tips: [
      'Keep your hips down — do not let them rise as you bring each knee in.',
      'Brace your core hard throughout to prevent the lower back from sagging.'
    ],
    mistakes: [
      'Letting the hips pike up with each knee drive, which removes core demand.',
      'Looking down at the floor, which puts the neck out of alignment with the spine.'
    ]
  },

  {
    id: 'battle-rope-double-waves',
    name: 'Battle Rope Double Waves',
    type: 'Other',
    equipment: 'Battle ropes',
    difficulty: 'Intermediate',
    primaryMuscles: ['Shoulders'],
    secondaryMuscles: ['Abs', 'Forearms'],
    image: 'images/exercises/battle-rope-double-waves/start.webp',
    images: [
      'images/exercises/battle-rope-double-waves/start.webp',
      'images/exercises/battle-rope-double-waves/end.webp'
    ],
    description: 'Battle rope double waves build conditioning as both arms create repeated waves through the ropes.',
    steps: [
      'Stand facing the rope anchor with feet about shoulder-width apart.',
      'Hold one rope end in each hand and bend your knees slightly.',
      'Raise and lower both arms together to send waves toward the anchor.',
      'Continue for the planned interval while maintaining a steady stance.'
    ],
    tips: [
      'Brace your abdomen and keep your shoulders relaxed between waves.',
      'Begin with short intervals and increase duration as your conditioning allows.'
    ],
    mistakes: [
      'Rounding the back or letting the knees collapse inward.',
      'Using only the wrists while the rest of the arms and shoulders stay rigid.'
    ]
  },

  {
    id: 'bear-crawl',
    name: 'Bear Crawl',
    type: 'Other',
    equipment: 'None',
    difficulty: 'Intermediate',
    primaryMuscles: ['Full body'],
    secondaryMuscles: ['Abs', 'Front shoulders', 'Quads', 'Glutes'],
    image: 'images/exercises/bear-crawl/start.webp',
    images: [
      'images/exercises/bear-crawl/start.webp',
      'images/exercises/bear-crawl/end.webp'
    ],
    description: 'The bear crawl challenges full-body coordination and core stability as you move on your hands and feet.',
    steps: [
      'Start on hands and knees with your hands below your shoulders.',
      'Lift your knees just off the floor while keeping your back level.',
      'Move one hand and the opposite foot forward a short distance.',
      'Continue alternating sides while keeping your hips steady.'
    ],
    tips: [
      'Take small controlled steps and keep your gaze on the floor.',
      'Keep your knees low and your abdomen braced.'
    ],
    mistakes: [
      'Allowing the hips to sway or rise high with each step.',
      'Taking steps so large that your torso rotates excessively.'
    ]
  },

  {
    id: 'box-jump',
    name: 'Box Jump',
    type: 'Other',
    equipment: 'Plyometric box',
    difficulty: 'Intermediate',
    primaryMuscles: ['Quads', 'Glutes'],
    secondaryMuscles: ['Calves'],
    image: 'images/exercises/box-jump/start.webp',
    images: [
      'images/exercises/box-jump/start.webp',
      'images/exercises/box-jump/end.webp'
    ],
    description: 'The box jump trains explosive lower-body power by jumping onto a stable raised platform.',
    steps: [
      'Stand facing a sturdy box with your feet about hip-width apart.',
      'Bend your hips and knees slightly and swing your arms to prepare.',
      'Jump onto the box and land softly with both feet.',
      'Stand tall, then step down carefully before the next repetition.'
    ],
    tips: [
      'Choose a box height that allows a controlled landing.',
      'Step down instead of jumping down to reduce repeated landing impact.'
    ],
    mistakes: [
      'Choosing a box that is too high to land on safely.',
      'Landing stiffly or letting the knees cave inward.'
    ]
  },

];
