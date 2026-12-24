// Auto-extracted & copy-edited from uploaded Algebra 2 HTML suite.
// Includes all 4 modules, 59 diagnostic items, 118 scaffolds, 87 practice problems,
// 120 quiz questions, and 148 Practice Test A/B items.

const MOD1 = (() => {
// Module 1: Relations and Functions
// 100% original questions modeled on Mod 1 skills (ZERO verbatim overlap with Algebra 2 - Mod 1.pdf)
// Every MC / multi-select item includes error-derived distractors and prepared optionFeedback pointers.

const frac = (n, d) => `<span class="frac"><span>${n}</span><span>${d}</span></span>`;
const MOD1 = {
  id: 'mod1',
  number: 1,
  title: 'Module 1: Relations & Functions',
  shortTitle: 'Relations & Functions',
  subtitle: 'Linear vs. nonlinear, intercepts, discrete/continuous, domain & range, extrema, symmetry, end behavior, transformations, piecewise & inequalities.',
  topTraps: [
    { title: 'x- vs. y-Intercepts', desc: 'x-intercept is (a, 0) where y = 0; y-intercept is (0, b) where x = 0.' },
    { title: 'Domain vs. Range', desc: 'Domain is x-values (left to right); Range is y-values (bottom to top).' },
    { title: 'Inside vs. Outside Shifts', desc: 'y = |x - h| + k moves RIGHT by h (sign flips!) and UP by k.' },
    { title: 'Even vs. Odd Symmetry', desc: 'Even mirrors across the y-axis; Odd rotates 180° around (0, 0).' },
    { title: 'Piecewise Dots & Inequalities', desc: 'Use closed dot/solid line for ≤, ≥ and open dot/dashed line for <, >.' }
  ],
  checklistItems: [
    'Tell linear (degree 1 in x and y) apart from nonlinear (x², √x, |x|)',
    'Write Domain (x) and Range (y) in both set-builder and interval notation',
    'Read relative maxima, relative minima, and end behavior arrows correctly',
    'Apply shifts, reflections, and vertical stretches to parent functions',
    'Match open/closed dots on piecewise graphs and shade linear inequalities'
  ],
  sections: [
    {
      id: 'sec1',
      title: '01 · Linearity, Intercepts & Domain/Range',
      subtitle: 'Classify relations, interpret intercepts in context, and read domain & range.',
      concepts: [
        { id: 'c1_lin', label: '1. Linear vs. Nonlinear', manipId: 'm1_linear', qIds: ['m1p1_1', 'm1p1_2', 'm1p1_3'] },
        { id: 'c1_int', label: '2. Context Intercepts', manipId: 'm1_intercepts', qIds: ['m1p1_4', 'm1p1_5'] },
        { id: 'c1_dom', label: '3. Discrete & Domain/Range', manipId: 'm1_domrange', qIds: ['m1p1_6', 'm1p1_7', 'm1p1_8'] }
      ],
      practice: [
        {
          id: 'm1p1_1', tag: 'Classify Relations',
          prompt: 'Classify each equation as <strong>Linear</strong> or <strong>Nonlinear</strong>.',
          type: 'multi_input',
          fields: [
            { key: 'e1', label: '4x - 7y = 21', kind: 'select', options: ['', 'Linear', 'Nonlinear'], ans: 'Linear' },
            { key: 'e2', label: 'f(x) = 5x² - 3', kind: 'select', options: ['', 'Linear', 'Nonlinear'], ans: 'Nonlinear' },
            { key: 'e3', label: 'y = 2 + √(9x)', kind: 'select', options: ['', 'Linear', 'Nonlinear'], ans: 'Nonlinear' }
          ],
          hint: 'Linear equations have x and y only to the 1st power (no x², √x, or x in a denominator).',
          explain: '4x - 7y = 21 is linear; x² and √(9x) make the other two nonlinear.'
        },
        {
          id: 'm1p1_2', tag: 'Table Rate Check',
          prompt: 'For points <span class="math">(0, 5), (2, 11), (4, 17), (6, 23)</span>, find the constant slope and decide if the relation is linear.',
          type: 'multi_input',
          fields: [
            { key: 'slope', label: 'Slope Δy/Δx', placeholder: '3', ans: 3 },
            { key: 'kind', label: 'Type', kind: 'select', options: ['', 'Linear', 'Nonlinear'], ans: 'Linear' }
          ],
          hint: 'Δy = +6 whenever Δx = +2, so Δy/Δx = 6/2.',
          explain: 'Constant slope = 3 means the relation is Linear.'
        },
        {
          id: 'm1p1_3', tag: 'Spot Nonlinear Equations',
          prompt: 'Which feature makes <span class="math">y = 8 - 3/x</span> nonlinear?',
          type: 'multi_input',
          fields: [
            { key: 'reason', label: 'Reason', kind: 'select', options: ['', 'Variable x is in the denominator', 'Constant 8 is positive', 'Coefficient -3 is negative'], ans: 'Variable x is in the denominator' }
          ],
          hint: 'A linear function can be written as y = mx + b.',
          explain: 'Dividing by x (x⁻¹) makes the graph a hyperbola, which is nonlinear.'
        },
        {
          id: 'm1p1_4', tag: 'Context Intercepts (Table)',
          prompt: 'A 60-gallon rainwater barrel drains steadily: Day 0 = 60 gal, Day 2 = 40 gal, Day 4 = 20 gal, Day 6 = 0 gal. Enter the x-intercept and y-intercept.',
          type: 'multi_input',
          fields: [
            { key: 'xint_x', label: 'x-int x', placeholder: 'x', ans: 6 },
            { key: 'xint_y', label: 'x-int y', placeholder: 'y', ans: 0 },
            { key: 'yint_x', label: 'y-int x', placeholder: 'x', ans: 0 },
            { key: 'yint_y', label: 'y-int y', placeholder: 'y', ans: 60 }
          ],
          hint: 'x-intercept is where Amount = 0; y-intercept is where Day = 0.',
          explain: 'x-intercept (6, 0) means 6 days to empty; y-intercept (0, 60) means 60 gallons initially.'
        },
        {
          id: 'm1p1_5', tag: 'Interpreting Intercepts',
          prompt: 'A prepaid bus pass starts at $48 and loses $6 per ride, reaching $0 after 8 rides. What does <span class="math">(8, 0)</span> represent?',
          type: 'multi_input',
          fields: [
            { key: 'meaning', label: 'Meaning of (8, 0)', kind: 'select', options: ['', '8 rides until the pass balance is $0', 'Initial balance of $8', '$8 left after 0 rides'], ans: '8 rides until the pass balance is $0' }
          ],
          hint: 'x = rides, y = dollars left.',
          explain: '(8, 0) means x = 8 rides leaves y = $0.'
        },
        {
          id: 'm1p1_6', tag: 'Discrete vs. Continuous',
          prompt: 'State whether a graph of 6 isolated plotted dots (no connecting curve) is <strong>Discrete</strong> or <strong>Continuous</strong>.',
          type: 'multi_input',
          fields: [
            { key: 'dc', label: 'Graph Type', kind: 'select', options: ['', 'Discrete', 'Continuous'], ans: 'Discrete' }
          ],
          hint: 'Discrete graphs consist of separate, unconnected points.',
          explain: 'Unconnected individual points form a Discrete graph.'
        },
        {
          id: 'm1p1_7', tag: 'Domain & Range (Ray)',
          prompt: 'A ray starts at closed point <span class="math">(0, -3)</span> and extends up and right forever through <span class="math">(4, 5)</span>. Pick its Domain and Range.',
          type: 'multi_input',
          fields: [
            { key: 'dom', label: 'Domain (Interval)', kind: 'select', options: ['', '[0, ∞)', '(-∞, 0]', '[-3, ∞)', '(-∞, ∞)'], ans: '[0, ∞)' },
            { key: 'rng', label: 'Range (Interval)', kind: 'select', options: ['', '[-3, ∞)', '(0, ∞)', '(-∞, -3]', '(-∞, ∞)'], ans: '[-3, ∞)' }
          ],
          hint: 'x starts at 0 and goes right forever; y starts at -3 and goes up forever.',
          explain: 'Domain is [0, ∞) and Range is [-3, ∞).'
        },
        {
          id: 'm1p1_8', tag: 'Set-Builder to Interval',
          prompt: 'Convert <span class="math">{y | y &ge; 4}</span> into interval notation.',
          type: 'multi_input',
          fields: [
            { key: 'intv', label: 'Interval Notation', kind: 'select', options: ['', '[4, ∞)', '(4, ∞)', '(-∞, 4]', '(-∞, 4)'], ans: '[4, ∞)' }
          ],
          hint: '≥ uses a square bracket [ on 4, and ∞ always uses ).',
          explain: 'y ≥ 4 includes 4 and goes up to infinity: [4, ∞).'
        }
      ],
      quiz: [
        {
          id: 'm1q1_1', multi: false, kind: 'mc',
          prompt: 'Which relation below is <strong>linear</strong>?',
          options: [
            { id: 'A', html: '<span class="math">y = 4x<sup>2</sup> - 7</span>' },
            { id: 'B', html: '<span class="math">6x - 5y = 30</span>' },
            { id: 'C', html: '<span class="math">y = 9 - <span class="rad"><span class="rad-sign">&radic;</span><span class="rad-body">2x</span></span></span>' },
            { id: 'D', html: '<span class="math">f(x) = |x + 3|</span>' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'The x² exponent creates a parabola (quadratic), which is nonlinear.',
            B: 'Correct! 6x - 5y = 30 is in Standard Linear Form Ax + By = C with both variables to the 1st power.',
            C: 'A square root around x creates a curved radical function, which is nonlinear.',
            D: 'Absolute value |x + 3| creates a V-shape corner, which is nonlinear.'
          },
          explain: 'Only 6x - 5y = 30 has x and y to the first power with no roots, exponents, or absolute values.'
        },
        {
          id: 'm1q1_2', multi: false, kind: 'mc',
          prompt: 'A pool tank drains linearly as shown: Hour 0 → 120 gal, Hour 1 → 96 gal, Hour 2 → 72 gal, Hour 5 → 0 gal. Identify the x-intercept and y-intercept and what they represent.',
          options: [
            { id: 'A', html: 'x-int (0, 120): initial gallons; y-int (5, 0): hours to empty' },
            { id: 'B', html: 'x-int (5, 0): hours to drain the tank; y-int (0, 120): starting gallons in the tank' },
            { id: 'C', html: 'x-int (0, 5): hours to drain; y-int (120, 0): starting gallons' },
            { id: 'D', html: 'x-int (5, 0): gallons left after 5 hours; y-int (0, 120): drain rate per hour' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'You swapped the x-intercept and y-intercept! Remember (x, 0) is on the x-axis and (0, y) is on the y-axis.',
            B: 'Correct! (5, 0) is where y = 0 gallons (5 hours to drain), and (0, 120) is where x = 0 hours (120 starting gallons).',
            C: 'You reversed the coordinates of both points—hour is x and gallons is y.',
            D: '120 is the starting amount at hour 0, not the drain rate (which is 24 gal/hr).'
          },
          explain: 'x-intercept (5, 0) gives hours until empty; y-intercept (0, 120) gives initial gallons.'
        },
        {
          id: 'm1q1_3', multi: false, kind: 'mc',
          prompt: 'Is the graph shown below discrete, continuous, both, or neither?',
          svgPrompt: { kind: 'discrete', points: [[-4,3],[-2,-1],[0,2],[3,4],[5,-3]], range: 6 },
          options: [
            { id: 'A', html: 'Discrete' },
            { id: 'B', html: 'Continuous' },
            { id: 'C', html: 'Both discrete and continuous' },
            { id: 'D', html: 'Neither discrete nor continuous' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Separate, unconnected plotted points represent a discrete relation.',
            B: 'A continuous graph has an unbroken curve or line connecting values without gaps.',
            C: 'A scatter of isolated points is discrete only, not continuous.',
            D: 'Isolated coordinate points are the classic example of a discrete graph.'
          },
          explain: 'Unconnected individual dots form a discrete graph.'
        },
        {
          id: 'm1q1_4', multi: false, kind: 'mc',
          prompt: 'Is the graph shown below discrete, continuous, both, or neither?',
          svgPrompt: { kind: 'poly', coeffs: [0.15, 0, -1.2, 0, 1], range: 5 },
          options: [
            { id: 'A', html: 'Discrete' },
            { id: 'B', html: 'Continuous' },
            { id: 'C', html: 'Both discrete and continuous' },
            { id: 'D', html: 'Neither discrete nor continuous' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'Discrete graphs consist of separate, unconnected dots—here the curve flows smoothly without breaks.',
            B: 'Correct! An unbroken smooth curve over an interval of real numbers is continuous.',
            C: 'A single smooth curve with no isolated points is continuous only.',
            D: 'Smooth unbroken curves are continuous.'
          },
          explain: 'An unbroken curve across all x-values is continuous.'
        },
        {
          id: 'm1q1_5', multi: false, kind: 'mc',
          prompt: 'Find the Domain and Range of the linear graph shown below (arrows on both ends).',
          svgPrompt: { kind: 'linear', m: 0.75, b: -2, range: 6 },
          options: [
            { id: 'A', html: 'Domain: <span class="math">{x | x &ge; 0}</span>, <span class="math">[0, &infin;)</span>; Range: <span class="math">{y | y &ge; -2}</span>, <span class="math">[-2, &infin;)</span>' },
            { id: 'B', html: 'Domain: <span class="math">{x | x &isin; &#8477;}</span>, <span class="math">(-&infin;, &infin;)</span>; Range: <span class="math">{y | y &isin; &#8477;}</span>, <span class="math">(-&infin;, &infin;)</span>' },
            { id: 'C', html: 'Domain: <span class="math">{x | x &isin; &#8477;}</span>, <span class="math">(-&infin;, &infin;)</span>; Range: <span class="math">{y | y &le; 0}</span>, <span class="math">(-&infin;, 0]</span>' },
            { id: 'D', html: 'Domain: <span class="math">{x | x &le; 0}</span>, <span class="math">(-&infin;, 0]</span>; Range: <span class="math">{y | y &isin; &#8477;}</span>, <span class="math">(-&infin;, &infin;)</span>' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'Arrows at both ends mean the line continues forever left/down AND right/up—do not stop at the y-intercept!',
            B: 'Correct! Non-vertical, non-horizontal lines with arrows on both ends span all real numbers for both Domain and Range.',
            C: 'Check the upward arrow on the right—y keeps rising toward +∞, not stopping at 0.',
            D: 'The left and right arrows show x goes from -∞ to +∞.'
          },
          explain: 'A slanted line extending infinitely in both directions has Domain (-∞, ∞) and Range (-∞, ∞).'
        },
        {
          id: 'm1q1_6', multi: false, kind: 'mc',
          prompt: 'Find the Domain and Range of the upward parabola with vertex <span class="math">(-1, -4)</span> shown below.',
          svgPrompt: { kind: 'parabola', a: 1, b: 2, c: -3, range: 6, points: [{x:-1,y:-4,color:'#4F46E5'}] },
          options: [
            { id: 'A', html: 'Domain: <span class="math">[-1, &infin;)</span>; Range: <span class="math">[-4, &infin;)</span>' },
            { id: 'B', html: 'Domain: <span class="math">(-&infin;, &infin;)</span>; Range: <span class="math">[-4, &infin;)</span>' },
            { id: 'C', html: 'Domain: <span class="math">(-&infin;, &infin;)</span>; Range: <span class="math">(-&infin;, -4]</span>' },
            { id: 'D', html: 'Domain: <span class="math">[-4, &infin;)</span>; Range: <span class="math">(-&infin;, &infin;)</span>' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'The left arm of the parabola goes to -∞ as well, so Domain is all real numbers (-∞, ∞), not [-1, ∞).',
            B: 'Correct! Domain spans (-∞, ∞) and the lowest y-value is -4 going up to ∞ → [-4, ∞).',
            C: 'The parabola opens UPWARD from y = -4, so y ≥ -4 ([-4, ∞)), not y ≤ -4.',
            D: 'You swapped Domain and Range! [-4, ∞) is the Range (y-values), not the Domain.'
          },
          explain: 'Domain is all real numbers (-∞, ∞); Range starts at vertex y = -4 and goes up: [-4, ∞).'
        },
        {
          id: 'm1q1_7', multi: false, kind: 'mc',
          prompt: 'Which equation is <strong>nonlinear</strong>?',
          options: [
            { id: 'A', html: '<span class="math">y = ' + frac('3', '4') + 'x - 5</span>' },
            { id: 'B', html: '<span class="math">2x + 9y = 18</span>' },
            { id: 'C', html: '<span class="math">y = 5 - x<sup>3</sup></span>' },
            { id: 'D', html: '<span class="math">f(x) = -6</span>' }
          ],
          ans: ['C'],
          optionFeedback: {
            A: 'y = (3/4)x - 5 is slope-intercept form of a line (linear).',
            B: '2x + 9y = 18 is standard form of a line (linear).',
            C: 'Correct! The exponent x³ makes this cubic function nonlinear.',
            D: 'f(x) = -6 is a constant horizontal line (linear).'
          },
          explain: 'x³ has degree 3, so y = 5 - x³ is nonlinear.'
        },
        {
          id: 'm1q1_8', multi: false, kind: 'mc',
          prompt: 'A hiker starts at 1,200 ft elevation and climbs 300 ft per hour. Which ordered pair is the <strong>y-intercept</strong>?',
          options: [
            { id: 'A', html: '(0, 1200)' },
            { id: 'B', html: '(1200, 0)' },
            { id: 'C', html: '(0, 300)' },
            { id: 'D', html: '(-4, 0)' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! At hour x = 0, the initial elevation is y = 1200 → (0, 1200).',
            B: 'You swapped x and y—time is x = 0 at the y-intercept.',
            C: '300 is the slope (rate per hour), not the starting elevation.',
            D: '(-4, 0) is the x-intercept (where y = 0), not the y-intercept.'
          },
          explain: 'The y-intercept occurs at x = 0, giving (0, 1200).'
        },
        {
          id: 'm1q1_9', multi: false, kind: 'mc',
          prompt: 'Write the range <span class="math">{y | y &le; 5}</span> in interval notation.',
          options: [
            { id: 'A', html: '<span class="math">(-&infin;, 5)</span>' },
            { id: 'B', html: '<span class="math">(-&infin;, 5]</span>' },
            { id: 'C', html: '<span class="math">[5, &infin;)</span>' },
            { id: 'D', html: '<span class="math">[5, -&infin;)</span>' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: '≤ includes 5, so use a square bracket ] on 5 instead of a parenthesis ).',
            B: 'Correct! Everything from -∞ up to and including 5 is (-∞, 5].',
            C: 'y ≤ 5 goes DOWN to -∞, not up to +∞.',
            D: 'Interval notation always writes the smaller value (-∞) on the left and larger value (5) on the right.'
          },
          explain: 'y ≤ 5 goes from -∞ to 5 inclusive: (-∞, 5].'
        },
        {
          id: 'm1q1_10', multi: true, kind: 'mc',
          prompt: 'Which of the following represent <strong>discrete</strong> situations? Select all that apply.',
          options: [
            { id: 'A', html: 'Number of concert tickets sold vs. total revenue' },
            { id: 'B', html: 'Exact temperature outdoors measured continuously over 24 hours' },
            { id: 'C', html: 'A set of 5 isolated points <span class="math">{(1,2), (2,5), (3,1), (4,0), (5,4)}</span>' },
            { id: 'D', html: 'Height of a growing tree recorded continuously over 10 years' }
          ],
          ans: ['A', 'C'],
          optionFeedback: {
            A: 'Correct! You can only sell whole numbers of tickets (0, 1, 2, 3...), making the domain discrete.',
            B: 'Time and temperature vary smoothly without gaps—that is continuous.',
            C: 'Correct! A finite list of separate ordered pairs is discrete.',
            D: 'Tree height over time is continuous.'
          },
          explain: 'Countable whole-number inputs (tickets) and finite point sets are discrete.'
        }
      ]
    },
    {
      id: 'sec2',
      title: '02 · Key Features, Extrema, Symmetry & End Behavior',
      subtitle: 'Compare extrema, identify relative max/min, symmetry, and end behavior.',
      concepts: [
        { id: 'c2_ext', label: '1. Extrema & Features', manipId: 'm1_features', qIds: ['m1p2_1', 'm1p2_2', 'm1p2_3'] },
        { id: 'c2_sym', label: '2. Symmetry & End Behavior', manipId: 'm1_symmetry', qIds: ['m1p2_4', 'm1p2_5', 'm1p2_6'] }
      ],
      practice: [
        {
          id: 'm1p2_1', tag: 'Comparing Minima',
          prompt: 'Function <span class="math">f(x)</span> has minimum at <span class="math">(2, -3)</span>. Function <span class="math">g(x)</span> has vertex/minimum at <span class="math">(-1, -5)</span>. Which function has the <strong>lesser minimum</strong>?',
          type: 'multi_input',
          fields: [
            { key: 'fn', label: 'Lesser minimum', kind: 'select', options: ['', 'f(x)', 'g(x)'], ans: 'g(x)' },
            { key: 'val', label: 'Minimum y-value of g(x)', placeholder: '-5', ans: -5 }
          ],
          hint: 'Compare the y-values: -5 < -3.',
          explain: 'g(x) has minimum -5, which is less than -3.'
        },
        {
          id: 'm1p2_2', tag: 'End Behavior Arrows',
          prompt: 'For a curve whose left arrow points DOWN and right arrow points UP, complete the end behavior.',
          type: 'multi_input',
          fields: [
            { key: 'left', label: 'As x → -∞, y →', kind: 'select', options: ['', '-∞', '+∞'], ans: '-∞' },
            { key: 'right', label: 'As x → +∞, y →', kind: 'select', options: ['', '-∞', '+∞'], ans: '+∞' }
          ],
          hint: 'Left = x → -∞; Right = x → +∞. Down = -∞; Up = +∞.',
          explain: 'Left down means y → -∞; right up means y → +∞.'
        },
        {
          id: 'm1p2_3', tag: 'Increasing / Decreasing Intervals',
          prompt: 'An upward parabola has vertex <span class="math">(4, -9)</span>. Over which x-interval is it <strong>increasing</strong>?',
          type: 'multi_input',
          fields: [
            { key: 'inc', label: 'Increasing interval', kind: 'select', options: ['', 'x > 4', 'x < 4', 'x > -9'], ans: 'x > 4' }
          ],
          hint: 'Use the vertex x-coordinate (4). Going up on the right side is x > 4.',
          explain: 'Opening upward means it decreases for x < 4 and increases for x > 4.'
        },
        {
          id: 'm1p2_4', tag: 'Relative Maxima & Minima',
          prompt: 'A smooth curve rises to a peak at <span class="math">(-2, 4)</span>, dips to a valley at <span class="math">(3, -2)</span>, then rises forever. Where is the <strong>relative maximum</strong>?',
          type: 'multi_input',
          fields: [
            { key: 'xmax', label: 'x-value of relative max', placeholder: '-2', ans: -2 },
            { key: 'xmin', label: 'x-value of relative min', placeholder: '3', ans: 3 }
          ],
          hint: 'Relative max = hilltop x; relative min = valley x.',
          explain: 'Relative maximum occurs at x = -2; relative minimum at x = 3.'
        },
        {
          id: 'm1p2_5', tag: 'Even vs. Odd Symmetry',
          prompt: 'Match each symmetry type to its visual rule.',
          type: 'multi_input',
          fields: [
            { key: 'even', label: 'Even symmetry', kind: 'select', options: ['', 'Reflects across y-axis (line symmetry)', 'Rotates 180° around origin (point symmetry)'], ans: 'Reflects across y-axis (line symmetry)' },
            { key: 'odd', label: 'Odd symmetry', kind: 'select', options: ['', 'Reflects across y-axis (line symmetry)', 'Rotates 180° around origin (point symmetry)'], ans: 'Rotates 180° around origin (point symmetry)' }
          ],
          hint: 'Even = mirror across y-axis (like y = x²). Odd = 180° turn around (0, 0) (like y = x³).',
          explain: 'Even has y-axis line symmetry; Odd has origin point symmetry.'
        },
        {
          id: 'm1p2_6', tag: 'Horizontal Line End Behavior',
          prompt: 'For the constant function <span class="math">g(x) = -4</span>, as <span class="math">x &rarr; &infin;</span>, what does <span class="math">y</span> approach?',
          type: 'multi_input',
          fields: [
            { key: 'lim', label: 'y approaches', placeholder: '-4', ans: -4 }
          ],
          hint: 'A horizontal line stays at y = -4 forever.',
          explain: 'Every point on g(x) = -4 has y = -4, so y → -4.'
        }
      ],
      quiz: [
        {
          id: 'm1q2_1', multi: true, kind: 'mc', graphOptions: true,
          prompt: 'For which graph(s) is it true that as <span class="math">x &rarr; &infin;, y &rarr; &infin;</span>? Select all that apply.',
          options: [
            { id: 'A', svg: { kind: 'linear', m: 2, b: 1, range: 5 } },
            { id: 'B', svg: { kind: 'linear', m: 0, b: -3, range: 5 } },
            { id: 'C', svg: { kind: 'parabola', a: -0.5, b: 2, c: 1, range: 5 } },
            { id: 'D', svg: { kind: 'poly', coeffs: [0.35, 0, -1, 0], range: 5 } }
          ],
          ans: ['A', 'D'],
          optionFeedback: {
            A: 'Correct! Positive slope line rises forever on the right (as x → ∞, y → ∞).',
            B: 'Horizontal line y = -3 stays at -3 forever (y → -3, not ∞).',
            C: 'This downward parabola drops toward -∞ on the right (y → -∞).',
            D: 'Correct! The right arm rises toward +∞ as x → ∞.'
          },
          explain: 'Graphs A and D have right-hand arrows pointing upward (y → ∞ as x → ∞).'
        },
        {
          id: 'm1q2_2', multi: false, kind: 'mc',
          prompt: 'Compare <span class="math">g(x)</span> shown on the graph with <span class="math">f(x)</span> described below: <br><em>f(x): Nonlinear, minimum at (2, 1), opens upward.</em><br>Which function has the <strong>lesser minimum</strong>?',
          svgPrompt: { kind: 'parabola', a: 1, b: -2, c: -1, range: 5, points: [{x:1,y:-2,color:'#4F46E5'}] },
          options: [
            { id: 'A', html: '<span class="math">f(x)</span>' },
            { id: 'B', html: '<span class="math">g(x)</span>' },
            { id: 'C', html: 'They have the same minimum' },
            { id: 'D', html: 'Neither has a minimum' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'f(x) has minimum y = 1, whereas the vertex of g(x) is down at y = -2 (-2 < 1).',
            B: 'Correct! g(x) reaches a minimum of y = -2, which is less than f(x)’s minimum of y = 1.',
            C: 'Compare the lowest y-values: -2 ≠ 1.',
            D: 'Both open upward, so both have minima.'
          },
          explain: 'g(x) has vertex (1, -2), so its minimum y = -2 is less than f(x)’s minimum y = 1.'
        },
        {
          id: 'm1q2_3', multi: false, kind: 'mc', graphOptions: true,
          prompt: 'Which graph matches these key features: <strong>Linear, decreasing for all x, x-intercept at (3, 0), y-intercept at (0, 2)</strong>?',
          options: [
            { id: 'A', svg: { kind: 'linear', m: -2/3, b: 2, range: 5, points: [{x:3,y:0},{x:0,y:2}] } },
            { id: 'B', svg: { kind: 'linear', m: 2/3, b: -2, range: 5 } },
            { id: 'C', svg: { kind: 'linear', m: -1.5, b: 3, range: 5 } },
            { id: 'D', svg: { kind: 'parabola', a: -0.5, b: 1, c: 2, range: 5 } }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Straight line sloping down from (0, 2) through (3, 0).',
            B: 'This line is INCREASING and has y-intercept (0, -2) instead of (0, 2).',
            C: 'You swapped the intercepts: (0, 3) and (2, 0) instead of (0, 2) and (3, 0).',
            D: 'A parabola is nonlinear!'
          },
          explain: 'Line through (0, 2) and (3, 0) decreases with slope -2/3 → Graph A.'
        },
        {
          id: 'm1q2_4', multi: false, kind: 'mc',
          prompt: 'For what value of <span class="math">x</span> does the graphed function have a <strong>relative maximum</strong>?',
          svgPrompt: { kind: 'poly', coeffs: [0.35, -0.525, -2.1, 1.5], range: 5 },
          options: [
            { id: 'A', html: '<span class="math">x &approx; -1</span>' },
            { id: 'B', html: '<span class="math">x &approx; 2</span>' },
            { id: 'C', html: '<span class="math">x &approx; 2.6</span>' },
            { id: 'D', html: '<span class="math">x = 1.5</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! The hilltop (local peak) occurs near x = -1.',
            B: 'Near x = 2 is a valley (relative MINIMUM), not a maximum.',
            C: '2.6 is the height (y-value) of the peak, not the x-value!',
            D: '1.5 is the y-intercept at x = 0, not the turning point peak.'
          },
          explain: 'A relative maximum is a local hilltop; here the peak is near x = -1.'
        },
        {
          id: 'm1q2_5', multi: true, kind: 'mc',
          prompt: 'Which key features describe the parabola <span class="math">f(x) = (x + 1)<sup>2</sup> - 4</span> shown below? Select all that apply.',
          svgPrompt: { kind: 'parabola', a: 1, b: 2, c: -3, range: 5, points: [{x:-1,y:-4,color:'#4F46E5'}] },
          options: [
            { id: 'A', html: '<span class="math">f(x)</span> has x-intercepts at <span class="math">(-3, 0)</span> and <span class="math">(1, 0)</span>.' },
            { id: 'B', html: 'As <span class="math">x &rarr; -&infin;, f(x) &rarr; &infin;</span> and as <span class="math">x &rarr; &infin;, f(x) &rarr; -&infin;</span>.' },
            { id: 'C', html: '<span class="math">f(x)</span> has a minimum value of <span class="math">-4</span>.' },
            { id: 'D', html: '<span class="math">f(x)</span> has a y-intercept at <span class="math">(0, -3)</span>.' },
            { id: 'E', html: '<span class="math">f(x)</span> has a minimum value of <span class="math">-1</span>.' }
          ],
          ans: ['A', 'C', 'D'],
          optionFeedback: {
            A: 'Correct! Setting (x + 1)² - 4 = 0 gives x = 1 and x = -3.',
            B: 'Both arms point UPWARD, so as x → ∞, f(x) → +∞ (not -∞).',
            C: 'Correct! The lowest y-value at the vertex (-1, -4) is -4.',
            D: 'Correct! Plugging x = 0 gives f(0) = 1 - 4 = -3 → (0, -3).',
            E: '-1 is the x-coordinate of the vertex, not the minimum y-value.'
          },
          explain: 'x-intercepts (-3, 0) and (1, 0), minimum value -4, and y-intercept (0, -3).'
        },
        {
          id: 'm1q2_6', multi: false, kind: 'mc',
          prompt: 'What type of symmetry does the W-shaped graph of <span class="math">f(x) = 0.25x<sup>4</sup> - 2x<sup>2</sup></span> exhibit?',
          svgPrompt: { kind: 'poly', coeffs: [0.25, 0, -2, 0, 0], range: 5 },
          options: [
            { id: 'A', html: 'odd symmetry (point symmetry)' },
            { id: 'B', html: 'even symmetry (line symmetry across y-axis)' },
            { id: 'C', html: 'Both odd and even symmetry' },
            { id: 'D', html: 'No symmetry' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'Rotating 180° flips the W upside down into an M, so it does not have odd symmetry.',
            B: 'Correct! The left half mirrors the right half across the y-axis (f(-x) = f(x)).',
            C: 'Only the zero function f(x) = 0 has both even and odd symmetry.',
            D: 'Look at the y-axis: both valleys match at (-2, -4) and (2, -4).'
          },
          explain: 'Mirror symmetry across the y-axis is even (line) symmetry.'
        },
        {
          id: 'm1q2_7', multi: false, kind: 'mc',
          prompt: 'Use the graph of <span class="math">f(x) = -0.3x<sup>3</sup> + 1.5x</span> to describe its end behavior.',
          svgPrompt: { kind: 'poly', coeffs: [-0.3, 0, 1.5, 0], range: 5 },
          options: [
            { id: 'A', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; &infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; -&infin;</span>' },
            { id: 'B', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; -&infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; &infin;</span>' },
            { id: 'C', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; &infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; &infin;</span>' },
            { id: 'D', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; -&infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; -&infin;</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! The left side rises to +∞ and the right side falls to -∞.',
            B: 'You reversed both ends—here the left arrow goes UP and the right arrow goes DOWN.',
            C: 'Right end goes down (-∞), not up (+∞).',
            D: 'Left end goes up (+∞), not down (-∞).'
          },
          explain: 'Negative leading cubic rises on the left (y → ∞) and falls on the right (y → -∞).'
        },
        {
          id: 'm1q2_8', multi: false, kind: 'mc',
          prompt: 'What type of symmetry does <span class="math">g(x) = x<sup>3</sup> - 3x</span> exhibit?',
          svgPrompt: { kind: 'poly', coeffs: [0.4, 0, -1.6, 0], range: 5 },
          options: [
            { id: 'A', html: 'odd symmetry (180° point symmetry about origin)' },
            { id: 'B', html: 'even symmetry (y-axis line symmetry)' },
            { id: 'C', html: 'Both odd and even symmetry' },
            { id: 'D', html: 'No symmetry' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Rotating the graph 180° around (0, 0) maps the curve onto itself (g(-x) = -g(x)).',
            B: 'Folding across the y-axis flips the peaks onto opposite sides vertically, so it is not even.',
            C: 'A nonzero cubic cannot be both even and odd.',
            D: 'Check (x, y) vs (-x, -y): every point has a matching opposite point across (0, 0).'
          },
          explain: '180° rotational symmetry about the origin is odd (point) symmetry.'
        },
        {
          id: 'm1q2_9', multi: false, kind: 'mc',
          prompt: 'A parabola opens downward with vertex <span class="math">(-2, 7)</span>. Over which interval is the function <strong>decreasing</strong>?',
          options: [
            { id: 'A', html: '<span class="math">x &lt; -2</span>' },
            { id: 'B', html: '<span class="math">x &gt; -2</span>' },
            { id: 'C', html: '<span class="math">y &lt; 7</span>' },
            { id: 'D', html: '<span class="math">x &gt; 7</span>' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'To the left of the peak (x < -2), a downward parabola is climbing UP (increasing), not decreasing.',
            B: 'Correct! After reaching its peak at x = -2, the curve falls downward for x > -2.',
            C: 'Increasing/decreasing intervals are always written using x-values, not y-values.',
            D: '7 is the y-coordinate of the vertex; use the x-coordinate -2.'
          },
          explain: 'A downward parabola increases for x < -2 and decreases for x > -2.'
        },
        {
          id: 'm1q2_10', multi: false, kind: 'mc',
          prompt: 'A continuous function has domain <span class="math">(-&infin;, &infin;)</span>, vertex at <span class="math">(5, 3)</span>, and end behavior <span class="math">y &rarr; -&infin;</span> on both ends. How many x-intercepts does it have?',
          options: [
            { id: 'A', html: '0' },
            { id: 'B', html: '1' },
            { id: 'C', html: '2' },
            { id: 'D', html: 'Cannot be determined' }
          ],
          ans: ['C'],
          optionFeedback: {
            A: 'Since the vertex y = +3 is ABOVE the x-axis and both ends drop to -∞, it must cross the x-axis twice!',
            B: '1 x-intercept happens only when the vertex touches y = 0.',
            C: 'Correct! Starting above the x-axis at (5, 3) and going to -∞ on both sides forces 2 x-intercepts.',
            D: 'The vertex height (+3) and downward end behavior uniquely guarantee 2 crossings.'
          },
          explain: 'Vertex above the x-axis with downward arms on both sides crosses the x-axis 2 times.'
        }
      ]
    },
    {
      id: 'sec3',
      title: '03 · Transformations, Piecewise & Inequalities',
      subtitle: 'Transform parent functions, evaluate/graph piecewise rules, and graph linear inequalities.',
      concepts: [
        { id: 'c3_trans', label: '1. Transformations', manipId: 'm1_transform', qIds: ['m1p3_1', 'm1p3_2', 'm1p3_3'] },
        { id: 'c3_piece', label: '2. Piecewise Functions', manipId: 'm1_piecewise', qIds: ['m1p3_4', 'm1p3_5'] },
        { id: 'c3_ineq', label: '3. Linear Inequalities', manipId: 'm1_ineq', qIds: ['m1p3_6', 'm1p3_7'] }
      ],
      practice: [
        {
          id: 'm1p3_1', tag: 'Single Translation',
          prompt: 'Describe the translation from <span class="math">y = x<sup>2</sup></span> to <span class="math">y = (x - 6)<sup>2</sup></span>.',
          type: 'multi_input',
          fields: [
            { key: 'dir', label: 'Direction', kind: 'select', options: ['', 'right', 'left', 'up', 'down'], ans: 'right' },
            { key: 'units', label: 'Units', placeholder: '6', ans: 6 }
          ],
          hint: 'Inside parentheses (x - h) flips the sign: -6 means RIGHT 6.',
          explain: '(x - 6)² shifts the parent parabola right 6 units.'
        },
        {
          id: 'm1p3_2', tag: 'Absolute Value Transformations',
          prompt: 'Identify every transformation from <span class="math">f(x) = |x|</span> to <span class="math">g(x) = -3|x - 4| + 2</span>.',
          type: 'multi_input',
          fields: [
            { key: 'refl', label: 'Reflected over x-axis?', kind: 'select', options: ['', 'Yes', 'No'], ans: 'Yes' },
            { key: 'stretch', label: 'Vertical stretch factor', placeholder: '3', ans: 3 },
            { key: 'horiz', label: 'Horizontal shift', kind: 'select', options: ['', 'Right 4', 'Left 4'], ans: 'Right 4' },
            { key: 'vert', label: 'Vertical shift', kind: 'select', options: ['', 'Up 2', 'Down 2'], ans: 'Up 2' }
          ],
          hint: '- flips over x-axis; 3 stretches vertically; (x - 4) moves right 4; +2 moves up 2.',
          explain: 'Reflected over x-axis, vertical stretch by 3, right 4, up 2.'
        },
        {
          id: 'm1p3_3', tag: 'Write Translated Equation',
          prompt: 'Write the vertex <span class="math">(h, k)</span> of <span class="math">y = (x + 5)<sup>2</sup> - 2</span>.',
          type: 'multi_input',
          fields: [
            { key: 'h', label: 'h', placeholder: '-5', ans: -5 },
            { key: 'k', label: 'k', placeholder: '-2', ans: -2 }
          ],
          hint: 'Left 5 (h = -5) and Down 2 (k = -2).',
          explain: 'Vertex is (-5, -2).'
        },
        {
          id: 'm1p3_4', tag: 'Piecewise Endpoints',
          prompt: 'For <span class="math">h(x) = { -2 if x &lt; 0;  x + 1 if x &ge; 0 }</span>, identify dot types at x = 0.',
          type: 'multi_input',
          fields: [
            { key: 'p1', label: 'At (0, -2) for x < 0', kind: 'select', options: ['', 'Open circle', 'Closed circle'], ans: 'Open circle' },
            { key: 'p2', label: 'At (0, 1) for x ≥ 0', kind: 'select', options: ['', 'Open circle', 'Closed circle'], ans: 'Closed circle' }
          ],
          hint: 'Strict < or > gets an open circle; ≤ or ≥ gets a closed circle.',
          explain: 'x < 0 has an open circle at (0, -2); x ≥ 0 has a closed circle at (0, 1).'
        },
        {
          id: 'm1p3_5', tag: 'Evaluate Piecewise Function',
          prompt: 'Using <span class="math">f(x) = { 3x - 1 if x &le; 2;  5 if x &gt; 2 }</span>, find <span class="math">f(2)</span> and <span class="math">f(4)</span>.',
          type: 'multi_input',
          fields: [
            { key: 'f2', label: 'f(2) =', placeholder: '5', ans: 5 },
            { key: 'f4', label: 'f(4) =', placeholder: '5', ans: 5 }
          ],
          hint: '2 satisfies x ≤ 2 → 3(2) - 1 = 5. 4 satisfies x > 2 → 5.',
          explain: 'f(2) = 3(2) - 1 = 5 and f(4) = 5.'
        },
        {
          id: 'm1p3_6', tag: 'Linear Inequality Boundary & Shade',
          prompt: 'Rewrite <span class="math">3y &ge; -6x + 9</span> in slope-intercept form and test <span class="math">(0, 0)</span>.',
          type: 'multi_input',
          fields: [
            { key: 'm', label: 'Slope m', placeholder: '-2', ans: -2 },
            { key: 'b', label: 'y-int b', placeholder: '3', ans: 3 },
            { key: 'line', label: 'Line type', kind: 'select', options: ['', 'Solid', 'Dashed'], ans: 'Solid' },
            { key: 'origin', label: 'Is (0, 0) shaded?', kind: 'select', options: ['', 'Yes (TRUE)', 'No (FALSE)'], ans: 'No (FALSE)' }
          ],
          hint: 'Divide by 3: y ≥ -2x + 3. At (0, 0): 0 ≥ 3 is FALSE.',
          explain: 'y ≥ -2x + 3 is SOLID and shaded ABOVE (away from (0, 0)).'
        },
        {
          id: 'm1p3_7', tag: 'Testing Points in Inequality',
          prompt: 'Which points satisfy <span class="math">2x - 4 &lt; -y</span>? Pick YES or NO for each.',
          type: 'multi_input',
          fields: [
            { key: 'pt1', label: '(0, 0)', kind: 'select', options: ['', 'YES', 'NO'], ans: 'YES' },
            { key: 'pt2', label: '(3, 1)', kind: 'select', options: ['', 'YES', 'NO'], ans: 'NO' },
            { key: 'pt3', label: '(-1, 5)', kind: 'select', options: ['', 'YES', 'NO'], ans: 'YES' }
          ],
          hint: 'Plug x and y in: (0,0) → -4 < 0 (YES). (3,1) → 2 < -1 (NO). (-1,5) → -6 < -5 (YES).',
          explain: '(0, 0) and (-1, 5) make the strict inequality true.'
        }
      ],
      quiz: [
        {
          id: 'm1q3_1', multi: false, kind: 'mc',
          prompt: 'Describe the translation from the parent function <span class="math">y = x<sup>2</sup></span> to <span class="math">y = (x + 5)<sup>2</sup></span>.',
          options: [
            { id: 'A', html: 'right 5 units' },
            { id: 'B', html: 'left 5 units' },
            { id: 'C', html: 'up 5 units' },
            { id: 'D', html: 'down 5 units' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'Remember inside parentheses the sign is opposite: (x + 5) = (x - (-5)) moves LEFT 5, not right 5.',
            B: 'Correct! Adding 5 inside the square shifts the graph left 5 units.',
            C: 'Vertical shifts (+5) go OUTSIDE the parentheses, like x² + 5.',
            D: 'Down 5 is x² - 5 (outside the square).'
          },
          explain: '(x + 5)² shifts horizontally left 5 units.'
        },
        {
          id: 'm1q3_2', multi: false, kind: 'mc',
          prompt: 'Describe ALL transformations of <span class="math">f(x) = |x|</span> to produce <span class="math">g(x) = -3|x - 4| + 7</span>.',
          options: [
            { id: 'A', html: 'Reflect over x-axis, vertical stretch by 3, right 4, up 7' },
            { id: 'B', html: 'Reflect over x-axis, vertical stretch by 3, left 4, up 7' },
            { id: 'C', html: 'Reflect over y-axis, vertical shrink by 3, right 4, down 7' },
            { id: 'D', html: 'Vertical stretch by 3, right 4, down 7' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Negative in front flips over the x-axis, 3 stretches vertically, (x - 4) moves right 4, and +7 moves up 7.',
            B: 'Sign error inside |x - 4|: subtracting 4 inside moves RIGHT 4, not left 4.',
            C: 'A leading negative outside |x| reflects across the x-axis (vertical flip), not the y-axis, and 3 > 1 is a stretch.',
            D: 'You missed the x-axis reflection from the negative sign and flipped +7 (up 7) to down 7.'
          },
          explain: 'g(x) = -3|x - 4| + 7 reflects over the x-axis, stretches vertically by 3, shifts right 4, and shifts up 7.'
        },
        {
          id: 'm1q3_3', multi: false, kind: 'mc',
          prompt: 'Which equation matches a parabola with vertex <span class="math">(4, -3)</span> and <span class="math">a = 1</span>?',
          options: [
            { id: 'A', html: '<span class="math">y = (x + 4)<sup>2</sup> - 3</span>' },
            { id: 'B', html: '<span class="math">y = (x - 4)<sup>2</sup> - 3</span>' },
            { id: 'C', html: '<span class="math">y = (x - 4)<sup>2</sup> + 3</span>' },
            { id: 'D', html: '<span class="math">y = (x - 3)<sup>2</sup> + 4</span>' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'Sign error on h: (x + 4)² puts the vertex at x = -4 instead of +4.',
            B: 'Correct! y = (x - h)² + k with (h, k) = (4, -3) is y = (x - 4)² - 3.',
            C: 'Do not flip the sign of k: -3 stays -3, not +3.',
            D: 'You swapped h and k!'
          },
          explain: 'Vertex (4, -3) gives y = (x - 4)² - 3.'
        },
        {
          id: 'm1q3_4', multi: false, kind: 'mc', graphOptions: true,
          prompt: 'Select the graph of <span class="math">3y &ge; -6x + 9</span>.',
          options: [
            { id: 'A', svg: { kind: 'linearIneq', m: -2, b: 3, dashed: false, shade: 'above', range: 5 } },
            { id: 'B', svg: { kind: 'linearIneq', m: -2, b: 3, dashed: true, shade: 'above', range: 5 } },
            { id: 'C', svg: { kind: 'linearIneq', m: -2, b: 3, dashed: false, shade: 'below', range: 5 } },
            { id: 'D', svg: { kind: 'linearIneq', m: 2, b: 3, dashed: false, shade: 'above', range: 5 } }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Dividing by 3 gives y ≥ -2x + 3: solid line (≥) with y-intercept 3, slope -2, shaded above.',
            B: '≥ includes the equal bar, so the boundary line must be SOLID, not dashed.',
            C: 'Test (0, 0): 0 ≥ 9 is FALSE, so shade ABOVE the line (away from (0, 0)), not below.',
            D: 'Check the slope sign: -6/3 = -2 (sloping down), not +2.'
          },
          explain: 'y ≥ -2x + 3 has slope -2, y-intercept 3, solid line, and shades above.'
        },
        {
          id: 'm1q3_5', multi: true, kind: 'mc',
          prompt: 'Select ALL points contained in the shaded region of <span class="math">4x - 6 &lt; -2y</span>.',
          options: [
            { id: 'A', html: '(0, 0)' },
            { id: 'B', html: '(2, 0)' },
            { id: 'C', html: '(-1, 4)' },
            { id: 'D', html: '(1, 1)' },
            { id: 'E', html: '(0, 3)' }
          ],
          ans: ['A', 'C'],
          optionFeedback: {
            A: 'Correct! 4(0) - 6 < -2(0) gives -6 < 0, which is TRUE.',
            B: 'Plug in (2, 0): 4(2) - 6 < -2(0) gives 2 < 0, which is FALSE.',
            C: 'Correct! 4(-1) - 6 < -2(4) gives -10 < -8, which is TRUE.',
            D: 'Plug in (1, 1): 4(1) - 6 = -2 and -2(1) = -2; -2 < -2 is FALSE (strict < excludes the boundary line).',
            E: 'Plug in (0, 3): -6 < -6 is FALSE (boundary point excluded by <).'
          },
          explain: 'Testing each point in 4x - 6 < -2y shows only (0, 0) and (-1, 4) make it strictly true.'
        },
        {
          id: 'm1q3_6', multi: false, kind: 'mc', graphOptions: true,
          prompt: 'Select the graph of <span class="math">h(x) = { -2 if x &lt; -1;  x + 1 if x &ge; 1 }</span>.',
          options: [
            {
              id: 'A',
              svg: {
                kind: 'piecewise', range: 5,
                pieces: [
                  { m: 0, b: -2, xMin: -5, xMax: -1, openEnd: true },
                  { m: 1, b: 1, xMin: 1, xMax: 5, closedStart: true }
                ]
              }
            },
            {
              id: 'B',
              svg: {
                kind: 'piecewise', range: 5,
                pieces: [
                  { m: 0, b: -2, xMin: -5, xMax: -1, closedEnd: true },
                  { m: 1, b: 1, xMin: 1, xMax: 5, openStart: true }
                ]
              }
            },
            {
              id: 'C',
              svg: {
                kind: 'piecewise', range: 5,
                pieces: [
                  { m: 0, b: 2, xMin: -5, xMax: -1, openEnd: true },
                  { m: 1, b: 1, xMin: 1, xMax: 5, closedStart: true }
                ]
              }
            },
            {
              id: 'D',
              svg: {
                kind: 'piecewise', range: 5,
                pieces: [
                  { m: 0, b: -2, xMin: -5, xMax: -1, openEnd: true },
                  { m: -1, b: 3, xMin: 1, xMax: 5, closedStart: true }
                ]
              }
            }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Horizontal ray y = -2 ends with an OPEN dot at (-1, -2), and line y = x + 1 starts with a CLOSED dot at (1, 2).',
            B: 'Open and closed circles are swapped! x < -1 needs OPEN at (-1, -2) and x ≥ 1 needs CLOSED at (1, 2).',
            C: 'The left piece is at y = +2 instead of y = -2.',
            D: 'The right piece slopes downward (-x + 3) instead of upward (x + 1).'
          },
          explain: 'y = -2 for x < -1 has an open dot at (-1, -2); y = x + 1 for x ≥ 1 has a closed dot at (1, 2) with slope 1.'
        },
        {
          id: 'm1q3_7', multi: false, kind: 'mc',
          prompt: 'Which transformation maps <span class="math">f(x) = |x|</span> to <span class="math">g(x) = ' + frac('1', '2') + '|x + 6| - 1</span>?',
          options: [
            { id: 'A', html: 'Vertical compression by 1/2, left 6, down 1' },
            { id: 'B', html: 'Vertical stretch by 2, right 6, down 1' },
            { id: 'C', html: 'Vertical compression by 1/2, right 6, down 1' },
            { id: 'D', html: 'Vertical compression by 1/2, left 6, up 1' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! 1/2 compresses vertically, (x + 6) shifts left 6, and -1 shifts down 1.',
            B: '1/2 is a vertical compression (0 < a < 1), and +6 inside shifts LEFT, not right.',
            C: 'Inside (x + 6) shifts LEFT 6, not right 6.',
            D: '-1 outside shifts DOWN 1, not up 1.'
          },
          explain: '1/2 compresses vertically, +6 inside shifts left 6, and -1 shifts down 1.'
        },
        {
          id: 'm1q3_8', multi: false, kind: 'mc',
          prompt: 'For <span class="math">p(x) = { 2x + 3 if x &lt; 1;  -x + 4 if x &ge; 1 }</span>, evaluate <span class="math">p(1)</span>.',
          options: [
            { id: 'A', html: '5' },
            { id: 'B', html: '3' },
            { id: 'C', html: '8' },
            { id: 'D', html: 'Undefined' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: '5 comes from plugging x = 1 into 2x + 3, but that rule is ONLY for x < 1 (strictly less than 1)!',
            B: 'Correct! Since 1 satisfies x ≥ 1, use -x + 4 → -(1) + 4 = 3.',
            C: 'Do not add both pieces together—evaluate only the branch whose condition includes x = 1.',
            D: 'Because the second branch uses ≥ 1, p(1) is defined.'
          },
          explain: 'x = 1 belongs to x ≥ 1, so p(1) = -1 + 4 = 3.'
        },
        {
          id: 'm1q3_9', multi: false, kind: 'mc',
          prompt: 'Which inequality describes the half-plane with a <strong>dashed</strong> line through <span class="math">(0, -2)</span> and <span class="math">(2, 2)</span> shaded <strong>below</strong> the line?',
          options: [
            { id: 'A', html: '<span class="math">y &lt; 2x - 2</span>' },
            { id: 'B', html: '<span class="math">y &le; 2x - 2</span>' },
            { id: 'C', html: '<span class="math">y &gt; 2x - 2</span>' },
            { id: 'D', html: '<span class="math">y &lt; -2x - 2</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Slope = (2 - (-2))/(2 - 0) = 2, y-intercept = -2, dashed + below is y < 2x - 2.',
            B: '≤ gives a SOLID line, not dashed.',
            C: 'y > shades ABOVE the line, not below.',
            D: 'Check the slope: from (0, -2) to (2, 2) rises +4 over +2, so slope is +2, not -2.'
          },
          explain: 'Slope 2, y-intercept -2, dashed + below gives y < 2x - 2.'
        },
        {
          id: 'm1q3_10', multi: false, kind: 'mc',
          prompt: 'If you shift <span class="math">f(x) = x<sup>2</sup></span> right 3 units and down 8 units, what is the new equation?',
          options: [
            { id: 'A', html: '<span class="math">g(x) = (x + 3)<sup>2</sup> - 8</span>' },
            { id: 'B', html: '<span class="math">g(x) = (x - 3)<sup>2</sup> - 8</span>' },
            { id: 'C', html: '<span class="math">g(x) = (x - 3)<sup>2</sup> + 8</span>' },
            { id: 'D', html: '<span class="math">g(x) = (x - 8)<sup>2</sup> - 3</span>' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: '(x + 3) shifts LEFT 3, not right 3.',
            B: 'Correct! Right 3 is (x - 3) and down 8 is -8.',
            C: '+8 shifts UP 8, not down 8.',
            D: 'You swapped the horizontal shift (3) and vertical shift (8).'
          },
          explain: 'Right 3 and down 8 produces (x - 3)² - 8.'
        }
      ]
    }
  ],

  // Diagnostic Test: 15 questions (5 per section)
  diagnostic: [
    {
      num: 1, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'Which equation represents a <strong>nonlinear</strong> function?',
      options: [
        { id: 'A', html: '<span class="math">5x + 2y = 14</span>' },
        { id: 'B', html: '<span class="math">y = 7 - 2x</span>' },
        { id: 'C', html: '<span class="math">y = 3x<sup>2</sup> + 1</span>' },
        { id: 'D', html: '<span class="math">f(x) = 4</span>' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: '5x + 2y = 14 is linear in standard form.',
        B: 'y = 7 - 2x is linear in slope-intercept form.',
        C: 'Correct! The x² term makes this quadratic (nonlinear).',
        D: 'f(x) = 4 is a constant linear function.'
      },
      explain: 'y = 3x² + 1 has degree 2, so it is nonlinear.'
    },
    {
      num: 2, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'A bakery starts with 90 loaves at 8 AM (Hour 0) and sells 15 loaves per hour until 0 loaves remain at Hour 6. What does the x-intercept <span class="math">(6, 0)</span> represent?',
      options: [
        { id: 'A', html: 'The bakery started with 6 loaves.' },
        { id: 'B', html: 'It took 6 hours to sell all 90 loaves.' },
        { id: 'C', html: '90 loaves remain after 6 hours.' },
        { id: 'D', html: 'The bakery sells 6 loaves per hour.' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Initial loaves is the y-intercept (0, 90), not (6, 0).',
        B: 'Correct! At x = 6 hours, y = 0 loaves remain.',
        C: 'y = 0 means 0 loaves remain, not 90.',
        D: 'The rate per hour is the slope (-15), not x = 6.'
      },
      explain: '(6, 0) means 6 hours pass until 0 loaves remain.'
    },
    {
      num: 3, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'Find the Domain and Range of the downward parabola with vertex <span class="math">(3, 5)</span>.',
      svgPrompt: { kind: 'parabola', a: -1, b: 6, c: -4, range: 6, points: [{x:3,y:5,color:'#4F46E5'}] },
      options: [
        { id: 'A', html: 'Domain: <span class="math">(-&infin;, &infin;)</span>; Range: <span class="math">(-&infin;, 5]</span>' },
        { id: 'B', html: 'Domain: <span class="math">(-&infin;, &infin;)</span>; Range: <span class="math">[5, &infin;)</span>' },
        { id: 'C', html: 'Domain: <span class="math">(-&infin;, 3]</span>; Range: <span class="math">(-&infin;, 5]</span>' },
        { id: 'D', html: 'Domain: <span class="math">(-&infin;, 5]</span>; Range: <span class="math">(-&infin;, &infin;)</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Both arms extend left/right forever ((-∞, ∞)), and y reaches a maximum of 5 ((-∞, 5]).',
        B: 'Because it opens DOWNWARD from y = 5, y ≤ 5 ((-∞, 5]), not [5, ∞).',
        C: 'Domain extends infinitely in both x-directions, not stopping at 3.',
        D: 'You swapped Domain and Range.'
      },
      explain: 'Domain is (-∞, ∞) and Range is (-∞, 5].'
    },
    {
      num: 4, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'A graph shows 7 separate dots representing quiz scores (1 through 7 quizzes) vs. total points. Is this graph discrete or continuous?',
      options: [
        { id: 'A', html: 'Discrete' },
        { id: 'B', html: 'Continuous' },
        { id: 'C', html: 'Both discrete and continuous' },
        { id: 'D', html: 'Neither discrete nor continuous' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Separate unconnected points represent a discrete relation.',
        B: 'Continuous graphs connect values smoothly with no gaps.',
        C: 'A set of isolated dots is discrete only.',
        D: 'Isolated points form a discrete graph.'
      },
      explain: 'Countable separated points are discrete.'
    },
    {
      num: 5, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'Write the domain <span class="math">{x | x &gt; -2}</span> in interval notation.',
      options: [
        { id: 'A', html: '<span class="math">[-2, &infin;)</span>' },
        { id: 'B', html: '<span class="math">(-2, &infin;)</span>' },
        { id: 'C', html: '<span class="math">(-&infin;, -2)</span>' },
        { id: 'D', html: '<span class="math">(-2, &infin;]</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Strict > does not include -2, so use parenthesis (, not bracket [.',
        B: 'Correct! Strictly greater than -2 is (-2, ∞).',
        C: 'x > -2 goes to +∞, not -∞.',
        D: 'Infinity never uses a square bracket ].'
      },
      explain: 'Strict > uses ( on -2 and ) on ∞: (-2, ∞).'
    },
    {
      num: 6, section: 'sec2', multi: true, kind: 'mc', graphOptions: true,
      prompt: 'For which graph(s) is it true that as <span class="math">x &rarr; -&infin;, y &rarr; -&infin;</span>? Select all that apply.',
      options: [
        { id: 'A', svg: { kind: 'linear', m: 1.5, b: -1, range: 5 } },
        { id: 'B', svg: { kind: 'parabola', a: 0.5, b: 0, c: -2, range: 5 } },
        { id: 'C', svg: { kind: 'parabola', a: -0.5, b: 0, c: 2, range: 5 } },
        { id: 'D', svg: { kind: 'linear', m: -1.5, b: 1, range: 5 } }
      ],
      ans: ['A', 'C'],
      optionFeedback: {
        A: 'Correct! On the left side (x → -∞), this positively sloped line goes down toward -∞.',
        B: 'An upward parabola rises toward +∞ on the left side.',
        C: 'Correct! A downward parabola falls toward -∞ on the left side.',
        D: 'A negatively sloped line rises toward +∞ on the left side.'
      },
      explain: 'As x → -∞ means look at the LEFT arrow: Graphs A and C point downward (-∞).'
    },
    {
      num: 7, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'Compare <span class="math">f(x)</span> (minimum at <span class="math">(4, -3)</span>) and <span class="math">g(x)</span> (minimum at <span class="math">(-2, -6)</span>). Which has the lesser minimum?',
      options: [
        { id: 'A', html: '<span class="math">f(x)</span>' },
        { id: 'B', html: '<span class="math">g(x)</span>' },
        { id: 'C', html: 'They are equal' },
        { id: 'D', html: 'Cannot be determined' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Compare the y-values (-3 vs -6), not the x-values (4 vs -2): -6 < -3.',
        B: 'Correct! Minimum y = -6 is less than minimum y = -3.',
        C: '-3 ≠ -6.',
        D: 'Both minima are given directly as y-coordinates.'
      },
      explain: '-6 is lower than -3, so g(x) has the lesser minimum.'
    },
    {
      num: 8, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'What type of symmetry does <span class="math">y = x<sup>4</sup> - 3x<sup>2</sup> + 2</span> have?',
      svgPrompt: { kind: 'poly', coeffs: [0.3, 0, -1.8, 0, 2], range: 5 },
      options: [
        { id: 'A', html: 'odd symmetry (point symmetry)' },
        { id: 'B', html: 'even symmetry (y-axis line symmetry)' },
        { id: 'C', html: 'Both odd and even' },
        { id: 'D', html: 'No symmetry' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'The graph does not match after a 180° rotation about the origin.',
        B: 'Correct! Even powers of x produce a graph symmetric across the y-axis.',
        C: 'Only y = 0 is both even and odd.',
        D: 'Both halves mirror across the y-axis.'
      },
      explain: 'Mirror symmetry across the y-axis is even symmetry.'
    },
    {
      num: 9, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'For the graph below, identify the x-value of its <strong>relative minimum</strong>.',
      svgPrompt: { kind: 'poly', coeffs: [0.35, -0.525, -2.1, 1.5], range: 5 },
      options: [
        { id: 'A', html: '<span class="math">x &approx; -1</span>' },
        { id: 'B', html: '<span class="math">x &approx; 2</span>' },
        { id: 'C', html: '<span class="math">x &approx; -2</span>' },
        { id: 'D', html: '<span class="math">x = 0</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Near x = -1 is a hilltop (relative MAXIMUM), not a relative minimum.',
        B: 'Correct! The valley (local bottom) occurs near x = 2.',
        C: '-2 is near the y-value of the valley, not the x-value.',
        D: 'At x = 0 the curve is decreasing, not at a turning point.'
      },
      explain: 'The local valley sits near x = 2.'
    },
    {
      num: 10, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'Describe the end behavior of <span class="math">f(x) = -2x<sup>4</sup> + 5x<sup>2</sup></span>.',
      options: [
        { id: 'A', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; -&infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; -&infin;</span>' },
        { id: 'B', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; &infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; &infin;</span>' },
        { id: 'C', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; &infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; -&infin;</span>' },
        { id: 'D', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; -&infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; &infin;</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Even degree (4) means both ends go the same direction, and negative lead (-2) sends both down to -∞.',
        B: 'You missed the negative leading coefficient -2, which flips both ends downward.',
        C: 'Opposite ends only occur for ODD degrees, whereas degree 4 is EVEN.',
        D: 'Opposite ends occur for odd degrees, not degree 4.'
      },
      explain: 'Even degree + negative leading coefficient → both ends fall to -∞.'
    },
    {
      num: 11, section: 'sec3', multi: false, kind: 'mc',
      prompt: 'How does <span class="math">y = x<sup>2</sup> - 7</span> shift from the parent function <span class="math">y = x<sup>2</sup></span>?',
      options: [
        { id: 'A', html: 'right 7 units' },
        { id: 'B', html: 'left 7 units' },
        { id: 'C', html: 'up 7 units' },
        { id: 'D', html: 'down 7 units' }
      ],
      ans: ['D'],
      optionFeedback: {
        A: 'Horizontal shifts are inside (x - 7)²; outside -7 shifts vertically.',
        B: 'Left 7 would be (x + 7)².',
        C: '+7 shifts up; -7 shifts down.',
        D: 'Correct! Subtracting 7 outside shifts down 7 units.'
      },
      explain: 'y = x² - 7 translates down 7 units.'
    },
    {
      num: 12, section: 'sec3', multi: false, kind: 'mc',
      prompt: 'Describe the transformations from <span class="math">f(x) = |x|</span> to <span class="math">g(x) = 4|x + 2| - 3</span>.',
      options: [
        { id: 'A', html: 'Vertical stretch by 4, left 2, down 3' },
        { id: 'B', html: 'Vertical stretch by 4, right 2, down 3' },
        { id: 'C', html: 'Vertical shrink by 4, left 2, up 3' },
        { id: 'D', html: 'Reflect over x-axis, stretch by 4, left 2, down 3' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Factor 4 > 1 stretches vertically, (x + 2) moves left 2, and -3 moves down 3.',
        B: 'Sign error inside |x + 2|: +2 inside moves LEFT 2, not right 2.',
        C: '4 > 1 is a stretch (not shrink) and -3 moves down (not up).',
        D: '4 is positive, so there is no reflection over the x-axis.'
      },
      explain: '4 stretches vertically, +2 inside shifts left 2, and -3 shifts down 3.'
    },
    {
      num: 13, section: 'sec3', multi: false, kind: 'mc',
      prompt: 'Evaluate <span class="math">h(-3)</span> for <span class="math">h(x) = { 4x + 5 if x &le; -3;  x<sup>2</sup> if x &gt; -3 }</span>.',
      options: [
        { id: 'A', html: '9' },
        { id: 'B', html: '-7' },
        { id: 'C', html: '2' },
        { id: 'D', html: '-17' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '9 comes from (-3)² in the second rule, which only applies for x > -3 (not x = -3).',
        B: 'Correct! Since -3 ≤ -3, use 4(-3) + 5 = -12 + 5 = -7.',
        C: 'Sum of the two branches—evaluate only the matching rule.',
        D: 'Arithmetic sign error: -12 + 5 = -7, not -17.'
      },
      explain: 'x = -3 satisfies x ≤ -3, giving 4(-3) + 5 = -7.'
    },
    {
      num: 14, section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
      prompt: 'Select the graph of <span class="math">2y &lt; 4x - 6</span>.',
      options: [
        { id: 'A', svg: { kind: 'linearIneq', m: 2, b: -3, dashed: true, shade: 'below', range: 5 } },
        { id: 'B', svg: { kind: 'linearIneq', m: 2, b: -3, dashed: false, shade: 'below', range: 5 } },
        { id: 'C', svg: { kind: 'linearIneq', m: 2, b: -3, dashed: true, shade: 'above', range: 5 } },
        { id: 'D', svg: { kind: 'linearIneq', m: 2, b: -6, dashed: true, shade: 'below', range: 5 } }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Dividing by 2 gives y < 2x - 3: dashed line (<), y-intercept -3, slope 2, shaded below.',
        B: 'Strict < requires a DASHED line, not solid.',
        C: 'Test (0, 0): 0 < -6 is FALSE, so shade BELOW (away from (0, 0)), not above.',
        D: 'You forgot to divide -6 by 2 when isolating y (-6/2 = -3).'
      },
      explain: 'y < 2x - 3 is dashed and shaded below.'
    },
    {
      num: 15, section: 'sec3', multi: true, kind: 'mc',
      prompt: 'Select ALL points in the solution region of <span class="math">y &ge; -2x + 3</span>.',
      options: [
        { id: 'A', html: '(0, 0)' },
        { id: 'B', html: '(0, 3)' },
        { id: 'C', html: '(2, 1)' },
        { id: 'D', html: '(1, 0)' }
      ],
      ans: ['B', 'C'],
      optionFeedback: {
        A: 'At (0, 0): 0 ≥ 3 is FALSE.',
        B: 'Correct! At (0, 3): 3 ≥ 3 is TRUE because ≥ includes the solid boundary.',
        C: 'Correct! At (2, 1): 1 ≥ -4 + 3 = -1 is TRUE.',
        D: 'At (1, 0): 0 ≥ -2 + 3 = 1 is FALSE.'
      },
      explain: '(0, 3) is on the solid boundary (3 ≥ 3) and (2, 1) gives 1 ≥ -1.'
    }
  ],

  // Practice Test A: 20 questions modeling Mod 1 Exam Blueprint (100% fresh numbers/graphs)
  testA: {
    id: 'testA',
    title: 'Practice Test A',
    subtitle: '20 questions covering all Module 1 Relations & Functions skills.',
    items: [
      {
        num: 1, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Which equation below is <strong>linear</strong>?',
        options: [
          { id: 'A', html: '<span class="math">h(x) = 2x<sup>2</sup> + 7</span>' },
          { id: 'B', html: '<span class="math">5x - 8y = -24</span>' },
          { id: 'C', html: '<span class="math">y = 4 - <span class="rad"><span class="rad-sign">&radic;</span><span class="rad-body">5x</span></span></span>' },
          { id: 'D', html: '<span class="math">y = |2x - 1|</span>' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'The x² term makes h(x) quadratic (nonlinear).',
          B: 'Correct! 5x - 8y = -24 is standard linear form Ax + By = C.',
          C: 'The square root √(5x) makes this nonlinear.',
          D: 'Absolute value |2x - 1| creates a sharp V-turn (nonlinear).'
        },
        explain: '5x - 8y = -24 has degree 1 in both x and y.'
      },
      {
        num: 2, section: 'sec1', multi: false, kind: 'mc',
        prompt: '<strong>SAVINGS:</strong> A gift card balance decreases steadily: Week 0 → $90, Week 1 → $72, Week 2 → $54, Week 5 → $0. Which statement accurately identifies and interprets the x- and y-intercepts?',
        options: [
          { id: 'A', html: 'x-int (0, 90): initial balance; y-int (5, 0): weeks to empty' },
          { id: 'B', html: 'x-int (5, 0): weeks to spend all money; y-int (0, 90): initial balance on the card' },
          { id: 'C', html: 'x-int (0, 5): weeks to empty; y-int (90, 0): initial balance' },
          { id: 'D', html: 'x-int (5, 0): dollars spent per week; y-int (0, 90): total weeks' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'You swapped the x-intercept and y-intercept.',
          B: 'Correct! (5, 0) means 5 weeks until $0 remains, and (0, 90) means $90 initially.',
          C: 'You reversed the (Week, Amount) coordinates.',
          D: '90 is the initial dollars at Week 0, not total weeks.'
        },
        explain: 'x-intercept (5, 0) is weeks to reach $0; y-intercept (0, 90) is starting dollars.'
      },
      {
        num: 3, section: 'sec2', multi: true, kind: 'mc', graphOptions: true,
        prompt: 'For which function(s) is it true that as <span class="math">x &rarr; &infin;, y &rarr; &infin;</span>? Select all that apply.',
        options: [
          { id: 'A', svg: { kind: 'linear', m: 2, b: -1, range: 5 } },
          { id: 'B', svg: { kind: 'linear', m: 0, b: 3, range: 5 } },
          { id: 'C', svg: { kind: 'poly', coeffs: [0.4, 0, -1.5, 0, 0], range: 5 } },
          { id: 'D', svg: { kind: 'parabola', a: -0.6, b: 2, c: 1, range: 5 } },
          { id: 'E', svg: { kind: 'poly', coeffs: [0.35, 0, -1, 0], range: 5 } }
        ],
        ans: ['A', 'C', 'E'],
        optionFeedback: {
          A: 'Correct! Positive-slope line goes up to +∞ as x → ∞.',
          B: 'Constant line y = 3 stays at 3 (does not go to ∞).',
          C: 'Correct! W-shaped curve rises toward +∞ on the right.',
          D: 'Downward parabola drops toward -∞ on the right.',
          E: 'Correct! Cubic with positive right end goes to +∞ as x → ∞.'
        },
        explain: 'Graphs A, C, and E all point upward on the far right (as x → ∞, y → ∞).'
      },
      {
        num: 4, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Compare <span class="math">g(x)</span> graphed below with <span class="math">f(x)</span>: <em>Nonlinear, decreasing for x &lt; 4, minimum at (4, -1), both ends go to +&infin;</em>. Which function has the <strong>lesser minimum</strong>?',
        svgPrompt: { kind: 'parabola', a: 1, b: -4, c: 2, range: 5, points: [{x:2,y:-2,color:'#4F46E5'}] },
        options: [
          { id: 'A', html: '<span class="math">f(x)</span>' },
          { id: 'B', html: '<span class="math">g(x)</span>' },
          { id: 'C', html: 'Same minimum' },
          { id: 'D', html: 'Neither has a minimum' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'f(x) has minimum y = -1, whereas g(x) reaches down to y = -2 (-2 < -1).',
          B: 'Correct! g(x) has vertex (2, -2), so its minimum -2 is less than -1.',
          C: '-1 ≠ -2.',
          D: 'Both open upward so both have minima.'
        },
        explain: 'g(x) has minimum y = -2 < f(x) minimum y = -1.'
      },
      {
        num: 5, section: 'sec2', multi: false, kind: 'mc', graphOptions: true,
        prompt: 'Use these key features to select the graph of <span class="math">f(x)</span>: <strong>Linear, increasing for all x, x-intercept at (2, 0), y-intercept at (0, -4), as x &rarr; -&infin;, y &rarr; -&infin;</strong>.',
        options: [
          { id: 'A', svg: { kind: 'linear', m: 2, b: -4, range: 5, points: [{x:2,y:0},{x:0,y:-4}] } },
          { id: 'B', svg: { kind: 'linear', m: 0.5, b: -2, range: 5 } },
          { id: 'C', svg: { kind: 'linear', m: -2, b: 4, range: 5 } },
          { id: 'D', svg: { kind: 'parabola', a: 1, b: 0, c: -4, range: 5 } }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Straight line passing through (0, -4) and (2, 0), increasing.',
          B: 'This line has y-intercept (0, -2) and x-intercept (4, 0) instead of (0, -4) and (2, 0).',
          C: 'This line is decreasing and crosses at (0, 4).',
          D: 'A parabola is nonlinear!'
        },
        explain: 'Line through (0, -4) and (2, 0) with positive slope 2 is Graph A.'
      },
      {
        num: 6, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Which equation matches a parabola translated to vertex <span class="math">(5, -4)</span> with <span class="math">a = 1</span>?',
        options: [
          { id: 'A', html: '<span class="math">y = (x + 5)<sup>2</sup> - 4</span>' },
          { id: 'B', html: '<span class="math">y = (x - 5)<sup>2</sup> - 4</span>' },
          { id: 'C', html: '<span class="math">y = (x - 5)<sup>2</sup> + 4</span>' },
          { id: 'D', html: '<span class="math">y = (x + 4)<sup>2</sup> - 5</span>' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: '(x + 5)² puts the vertex at x = -5 instead of +5.',
          B: 'Correct! Right 5 is (x - 5) and down 4 is -4.',
          C: '+4 puts the vertex up at y = +4 instead of -4.',
          D: 'You swapped h and k and flipped signs.'
        },
        explain: 'Vertex (5, -4) gives y = (x - 5)² - 4.'
      },
      {
        num: 7, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'For what value of <span class="math">x</span> does the graphed function have a <strong>relative maximum</strong>?',
        svgPrompt: { kind: 'poly', coeffs: [0.3, 0.3, -2.1, -0.5], range: 5 },
        options: [
          { id: 'A', html: '<span class="math">x &approx; -1.9</span>' },
          { id: 'B', html: '<span class="math">x &approx; 1.2</span>' },
          { id: 'C', html: '<span class="math">x &approx; 2.4</span>' },
          { id: 'D', html: '<span class="math">x = -0.5</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! The local peak (hilltop) occurs near x = -1.9.',
          B: 'Near x = 1.2 is the local valley (relative minimum), not maximum.',
          C: '2.4 is close to the y-value at the peak rather than the x-value.',
          D: '-0.5 is the y-intercept at x = 0.'
        },
        explain: 'Derivative 0.9x² + 0.6x - 2.1 = 0 has its local maximum root at x ≈ -1.9.'
      },
      {
        num: 8, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'True or false: The graph shown below is <strong>discrete</strong>.',
        svgPrompt: { kind: 'discrete', points: [[-3,4],[-1,-2],[1,3],[4,-1]], range: 5 },
        options: [
          { id: 'A', html: 'True' },
          { id: 'B', html: 'False' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Distinct, unconnected points define a discrete graph.',
          B: 'Only connected curves/lines are continuous; isolated dots are discrete (True).'
        },
        explain: 'Isolated dots without connecting lines are discrete (True).'
      },
      {
        num: 9, section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
        prompt: 'Select the graph of <span class="math">2y &ge; -4x + 6</span>.',
        options: [
          { id: 'A', svg: { kind: 'linearIneq', m: -2, b: 3, dashed: true, shade: 'above', range: 5 } },
          { id: 'B', svg: { kind: 'linearIneq', m: -2, b: 3, dashed: false, shade: 'above', range: 5 } },
          { id: 'C', svg: { kind: 'linearIneq', m: -2, b: 3, dashed: false, shade: 'below', range: 5 } },
          { id: 'D', svg: { kind: 'linearIneq', m: -2, b: 6, dashed: false, shade: 'above', range: 5 } }
        ],
        ans: ['B'],
        optionFeedback: {
          A: '≥ includes the equal bar, so use a SOLID line, not dashed.',
          B: 'Correct! y ≥ -2x + 3 has a solid line through (0, 3) with slope -2 and shades above.',
          C: 'Test (0, 0): 0 ≥ 6 is FALSE, so shade ABOVE (away from (0, 0)), not below.',
          D: 'You forgot to divide +6 by 2 (6/2 = 3, not 6).'
        },
        explain: 'y ≥ -2x + 3 is solid and shaded above.'
      },
      {
        num: 10, section: 'sec2', multi: true, kind: 'mc',
        prompt: 'Which key features describe <span class="math">f(x) = (x - 2)<sup>2</sup> - 4</span> shown below? Select all that apply.',
        svgPrompt: { kind: 'parabola', a: 1, b: -4, c: 0, range: 5, points: [{x:2,y:-4,color:'#4F46E5'}] },
        options: [
          { id: 'A', html: '<span class="math">f(x)</span> has an x-intercept at <span class="math">(4, 0)</span>.' },
          { id: 'B', html: 'As <span class="math">x &rarr; -&infin;, f(x) &rarr; &infin;</span> and as <span class="math">x &rarr; &infin;, f(x) &rarr; -&infin;</span>.' },
          { id: 'C', html: '<span class="math">f(x)</span> has a minimum value of <span class="math">2</span>.' },
          { id: 'D', html: '<span class="math">f(x)</span> has a y-intercept at <span class="math">(0, 0)</span>.' },
          { id: 'E', html: '<span class="math">f(x)</span> has a minimum value of <span class="math">-4</span>.' }
        ],
        ans: ['A', 'D', 'E'],
        optionFeedback: {
          A: 'Correct! At x = 4, (4 - 2)² - 4 = 0 → (4, 0).',
          B: 'Both ends go UP (+∞), not down to -∞ on the right.',
          C: '2 is the x-coordinate of the vertex; the minimum VALUE is y = -4.',
          D: 'Correct! At x = 0, (-2)² - 4 = 0 → (0, 0).',
          E: 'Correct! The lowest y-value at the vertex (2, -4) is -4.'
        },
        explain: 'x-intercept (4, 0), y-intercept (0, 0), and minimum value -4.'
      },
      {
        num: 11, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'What type of symmetry does the graph below exhibit?',
        svgPrompt: { kind: 'poly', coeffs: [0.25, 0, -2, 0, 1], range: 5 },
        options: [
          { id: 'A', html: 'odd symmetry (point symmetry)' },
          { id: 'B', html: 'even symmetry (line symmetry)' },
          { id: 'C', html: 'Both odd and even symmetry' },
          { id: 'D', html: 'No symmetry' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: '180° rotation flips the curve upside down, so it is not odd.',
          B: 'Correct! Symmetric reflection across the y-axis is even (line) symmetry.',
          C: 'A nonzero quartic cannot be both even and odd.',
          D: 'Notice left and right sides mirror across the y-axis.'
        },
        explain: 'Line symmetry across the y-axis is even symmetry.'
      },
      {
        num: 12, section: 'sec3', multi: true, kind: 'mc',
        prompt: 'Select ALL points contained in the shaded region of <span class="math">2x - 6 &lt; -3y</span>.',
        options: [
          { id: 'A', html: '(0, 0)' },
          { id: 'B', html: '(3, 0)' },
          { id: 'C', html: '(-3, 2)' },
          { id: 'D', html: '(1, 2)' },
          { id: 'E', html: '(4, 1)' }
        ],
        ans: ['A', 'C'],
        optionFeedback: {
          A: 'Correct! 2(0) - 6 < -3(0) gives -6 < 0 (TRUE).',
          B: 'At (3, 0): 6 - 6 < 0 gives 0 < 0, which is FALSE (boundary excluded by <).',
          C: 'Correct! 2(-3) - 6 < -3(2) gives -12 < -6 (TRUE).',
          D: 'At (1, 2): 2 - 6 < -6 gives -4 < -6, which is FALSE.',
          E: 'At (4, 1): 8 - 6 < -3 gives 2 < -3, which is FALSE.'
        },
        explain: 'Only (0, 0) and (-3, 2) satisfy 2x - 6 < -3y.'
      },
      {
        num: 13, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Select the Domain and Range of the linear graph shown below (arrows on both ends).',
        svgPrompt: { kind: 'linear', m: -1, b: 3, range: 5 },
        options: [
          { id: 'A', html: 'Domain: <span class="math">{x | x &ge; 0}</span>, <span class="math">[0, &infin;)</span>; Range: <span class="math">{y | y &le; 3}</span>, <span class="math">(-&infin;, 3]</span>' },
          { id: 'B', html: 'Domain: <span class="math">{x | x &isin; &#8477;}</span>, <span class="math">(-&infin;, &infin;)</span>; Range: <span class="math">{y | y &isin; &#8477;}</span>, <span class="math">(-&infin;, &infin;)</span>' },
          { id: 'C', html: 'Domain: <span class="math">{x | x &isin; &#8477;}</span>, <span class="math">(-&infin;, &infin;)</span>; Range: <span class="math">{y | y &ge; 0}</span>, <span class="math">[0, &infin;)</span>' },
          { id: 'D', html: 'Domain: <span class="math">{x | x &le; 3}</span>, <span class="math">(-&infin;, 3]</span>; Range: <span class="math">{y | y &isin; &#8477;}</span>, <span class="math">(-&infin;, &infin;)</span>' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'Arrows at both ends show the line extends indefinitely beyond (0, 3).',
          B: 'Correct! Both Domain and Range are all real numbers (-∞, ∞).',
          C: 'The right arrow continues below the x-axis toward y → -∞.',
          D: 'The x-values extend past 3 toward +∞ as well.'
        },
        explain: 'An infinite non-horizontal, non-vertical line has Domain ℝ and Range ℝ.'
      },
      {
        num: 14, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'State whether the continuous W-curve shown below is discrete, continuous, both, or neither.',
        svgPrompt: { kind: 'poly', coeffs: [0.35, 0, -2.2, 0, 0], range: 5 },
        options: [
          { id: 'A', html: 'Discrete' },
          { id: 'B', html: 'Continuous' },
          { id: 'C', html: 'Both discrete and continuous' },
          { id: 'D', html: 'Neither discrete nor continuous' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'Discrete graphs consist of separate points without connecting curves.',
          B: 'Correct! An unbroken curve is continuous.',
          C: 'A single connected curve is continuous only.',
          D: 'Unbroken curves are continuous.'
        },
        explain: 'An unbroken smooth curve is continuous.'
      },
      {
        num: 15, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Describe the translation from <span class="math">y = x<sup>2</sup></span> to <span class="math">y = x<sup>2</sup> - 6</span>.',
        options: [
          { id: 'A', html: 'right 6 units' },
          { id: 'B', html: 'left 6 units' },
          { id: 'C', html: 'up 6 units' },
          { id: 'D', html: 'down 6 units' }
        ],
        ans: ['D'],
        optionFeedback: {
          A: 'Right 6 would be (x - 6)².',
          B: 'Left 6 would be (x + 6)².',
          C: '+6 moves up; -6 moves down.',
          D: 'Correct! Subtracting 6 outside x² shifts down 6 units.'
        },
        explain: 'y = x² - 6 shifts the parent parabola down 6 units.'
      },
      {
        num: 16, section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
        prompt: 'Select the graph of <span class="math">h(x) = { -1 if x &lt; -2;  x - 1 if x &ge; 1 }</span>.',
        options: [
          {
            id: 'A',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: 0, b: -1, xMin: -5, xMax: -2, openEnd: true },
                { m: 1, b: -1, xMin: 1, xMax: 5, closedStart: true }
              ]
            }
          },
          {
            id: 'B',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: 0, b: -1, xMin: -5, xMax: -2, closedEnd: true },
                { m: 1, b: -1, xMin: 1, xMax: 5, openStart: true }
              ]
            }
          },
          {
            id: 'C',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: 0, b: 1, xMin: -5, xMax: -2, openEnd: true },
                { m: 1, b: -1, xMin: 1, xMax: 5, closedStart: true }
              ]
            }
          },
          {
            id: 'D',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: 0, b: -1, xMin: -5, xMax: -2, openEnd: true },
                { m: 1, b: 1, xMin: 1, xMax: 5, closedStart: true }
              ]
            }
          }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Open circle at (-2, -1) going left, and closed circle at (1, 0) with slope +1 going right.',
          B: 'Open and closed circles are swapped! x < -2 is open; x ≥ 1 is closed.',
          C: 'The left constant ray should be at y = -1, not y = +1.',
          D: 'At x = 1, x - 1 = 0 (closed dot at (1, 0)), not (1, 2).'
        },
        explain: 'Open dot at (-2, -1) for x < -2; closed dot at (1, 0) going up with slope 1 for x ≥ 1.'
      },
      {
        num: 17, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Use the graph below to describe the end behavior of the function.',
        svgPrompt: { kind: 'poly', coeffs: [-0.35, 0, 1.4, 0], range: 5 },
        options: [
          { id: 'A', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; &infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; -&infin;</span>' },
          { id: 'B', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; -&infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; -&infin;</span>' },
          { id: 'C', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; &infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; &infin;</span>' },
          { id: 'D', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; -&infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; &infin;</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Left arrow rises to +∞; right arrow falls to -∞.',
          B: 'Left arrow goes UP (+∞), not down.',
          C: 'Right arrow goes DOWN (-∞), not up.',
          D: 'You reversed both ends.'
        },
        explain: 'As x → -∞, y → ∞ and as x → ∞, y → -∞.'
      },
      {
        num: 18, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Describe ALL transformations of <span class="math">f(x) = |x|</span> to form <span class="math">g(x) = -4|x - 2| + 3</span>.',
        options: [
          { id: 'A', html: 'Reflect over x-axis, vertical stretch by 4, right 2, up 3' },
          { id: 'B', html: 'Reflect over x-axis, vertical stretch by 4, left 2, up 3' },
          { id: 'C', html: 'Reflect over y-axis, vertical stretch by 4, right 2, down 3' },
          { id: 'D', html: 'Vertical stretch by 4, right 2, up 3' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Negative flips over x-axis, 4 stretches vertically, (x - 2) shifts right 2, and +3 shifts up 3.',
          B: '(x - 2) shifts RIGHT 2, not left 2.',
          C: 'Negative outside reflects over the x-axis (not y-axis), and +3 shifts up (not down).',
          D: 'You omitted the x-axis reflection from the negative sign in front.'
        },
        explain: 'Reflect across x-axis, vertical stretch 4, right 2, up 3.'
      },
      {
        num: 19, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'For <span class="math">f(x) = (x - 2)<sup>2</sup> - 9</span> (vertex <span class="math">(2, -9)</span>, x-intercepts <span class="math">(-1, 0), (5, 0)</span>, y-intercept <span class="math">(0, -5)</span>), identify its <strong>Range</strong> and <strong>increasing interval</strong>.',
        options: [
          { id: 'A', html: 'Range: <span class="math">[-9, &infin;)</span>; Increasing: <span class="math">(2, &infin;)</span>' },
          { id: 'B', html: 'Range: <span class="math">[2, &infin;)</span>; Increasing: <span class="math">(-9, &infin;)</span>' },
          { id: 'C', html: 'Range: <span class="math">(-&infin;, -9]</span>; Increasing: <span class="math">(-&infin;, 2)</span>' },
          { id: 'D', html: 'Range: <span class="math">[-9, &infin;)</span>; Increasing: <span class="math">(-&infin;, 2)</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Minimum y is -9 going up ([-9, ∞)), and it rises to the right of x = 2 ((2, ∞)).',
          B: 'You swapped x = 2 and y = -9!',
          C: 'Because a = 1 > 0 opens upward, Range is [-9, ∞) and increasing is (2, ∞).',
          D: 'To the left of the vertex ((-∞, 2)), the upward parabola is DECREASING, not increasing.'
        },
        explain: 'Range is [-9, ∞); increasing interval is (2, ∞).'
      },
      {
        num: 20, section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
        prompt: 'Select the graph of the piecewise function <span class="math">f(x) = { -' + frac('1', '2') + 'x + 2 if x &le; 0;  -3 if x &gt; 2 }</span>.',
        options: [
          {
            id: 'A',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: -0.5, b: 2, xMin: -5, xMax: 0, closedEnd: true },
                { m: 0, b: -3, xMin: 2, xMax: 5, openStart: true }
              ]
            }
          },
          {
            id: 'B',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: -0.5, b: 2, xMin: -5, xMax: 0, openEnd: true },
                { m: 0, b: -3, xMin: 2, xMax: 5, closedStart: true }
              ]
            }
          },
          {
            id: 'C',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: 0.5, b: 2, xMin: -5, xMax: 0, closedEnd: true },
                { m: 0, b: -3, xMin: 2, xMax: 5, openStart: true }
              ]
            }
          },
          {
            id: 'D',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: -0.5, b: 2, xMin: -5, xMax: 0, closedEnd: true },
                { m: 0, b: 3, xMin: 2, xMax: 5, openStart: true }
              ]
            }
          }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Line y = -½x + 2 ends with a CLOSED dot at (0, 2), and ray y = -3 starts with an OPEN dot at (2, -3).',
          B: 'Open and closed circles are swapped! x ≤ 0 gets CLOSED at (0, 2), and x > 2 gets OPEN at (2, -3).',
          C: 'The left line has positive slope +½ instead of -½.',
          D: 'The right constant ray is at y = +3 instead of y = -3.'
        },
        explain: 'x ≤ 0 has closed dot at (0, 2) with slope -1/2; x > 2 has open dot at (2, -3) horizontally.'
      }
    ]
  },

  // Practice Test B: 20 fresh questions (distinct from Test A and Mod 1 PDF)
  testB: {
    id: 'testB',
    title: 'Practice Test B',
    subtitle: '20 new questions · Second full Module 1 practice test.',
    items: [
      {
        num: 1, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Which equation below is <strong>linear</strong>?',
        options: [
          { id: 'A', html: '<span class="math">y = x<sup>3</sup> - 4</span>' },
          { id: 'B', html: '<span class="math">y = 5 - <span class="rad"><span class="rad-sign">&radic;</span><span class="rad-body">x + 1</span></span></span>' },
          { id: 'C', html: '<span class="math">7x + 3y = 12</span>' },
          { id: 'D', html: '<span class="math">f(x) = ' + frac('4', 'x') + ' + 2</span>' }
        ],
        ans: ['C'],
        optionFeedback: {
          A: 'Cubic exponent x³ makes this nonlinear.',
          B: 'Square root around x makes this nonlinear.',
          C: 'Correct! 7x + 3y = 12 is linear in Standard Form.',
          D: 'Variable x in the denominator makes this a nonlinear rational function.'
        },
        explain: '7x + 3y = 12 has only first-degree x and y terms.'
      },
      {
        num: 2, section: 'sec1', multi: false, kind: 'mc',
        prompt: '<strong>CANDLE:</strong> A candle burns steadily: Hour 0 → 12 in, Hour 2 → 9 in, Hour 4 → 6 in, Hour 8 → 0 in. Identify and interpret the x- and y-intercepts.',
        options: [
          { id: 'A', html: 'x-int (8, 0): hours until the candle burns out; y-int (0, 12): initial height of the candle' },
          { id: 'B', html: 'x-int (0, 12): initial height; y-int (8, 0): hours to burn out' },
          { id: 'C', html: 'x-int (0, 8): hours to burn out; y-int (12, 0): initial height' },
          { id: 'D', html: 'x-int (8, 0): inches remaining after 8 hours; y-int (0, 12): burn rate per hour' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! (8, 0) is x = 8 hours when height y = 0; (0, 12) is initial height 12 inches at Hour 0.',
          B: 'You swapped the x-intercept and y-intercept.',
          C: 'Coordinates are reversed—hours is x and inches is y.',
          D: 'At Hour 8, height is 0 inches, and 12 is initial height rather than burn rate.'
        },
        explain: 'x-intercept (8, 0) gives hours to burn completely; y-intercept (0, 12) gives starting height.'
      },
      {
        num: 3, section: 'sec2', multi: true, kind: 'mc', graphOptions: true,
        prompt: 'For which graph(s) is it true that as <span class="math">x &rarr; -&infin;, y &rarr; &infin;</span>? Select all that apply.',
        options: [
          { id: 'A', svg: { kind: 'linear', m: -2, b: 1, range: 5 } },
          { id: 'B', svg: { kind: 'parabola', a: 0.5, b: 0, c: -3, range: 5 } },
          { id: 'C', svg: { kind: 'parabola', a: -0.5, b: 0, c: 3, range: 5 } },
          { id: 'D', svg: { kind: 'poly', coeffs: [0.35, 0, -1, 0], range: 5 } }
        ],
        ans: ['A', 'B'],
        optionFeedback: {
          A: 'Correct! Moving far left (x → -∞), this negative-slope line rises toward +∞.',
          B: 'Correct! Upward parabola rises toward +∞ on the left.',
          C: 'Downward parabola falls toward -∞ on the left.',
          D: 'Positive cubic falls toward -∞ on the left.'
        },
        explain: 'Look at the LEFT arrow (x → -∞): Graphs A and B point upward to +∞.'
      },
      {
        num: 4, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Compare <span class="math">g(x)</span> graphed below with <span class="math">f(x)</span>: <em>Nonlinear, minimum at (-3, -4), opens upward</em>. Which has the <strong>lesser minimum</strong>?',
        svgPrompt: { kind: 'parabola', a: 1, b: 2, c: -1, range: 5, points: [{x:-1,y:-2,color:'#4F46E5'}] },
        options: [
          { id: 'A', html: '<span class="math">f(x)</span>' },
          { id: 'B', html: '<span class="math">g(x)</span>' },
          { id: 'C', html: 'Equal minima' },
          { id: 'D', html: 'Neither has a minimum' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! f(x) reaches down to y = -4, whereas g(x) only reaches y = -2 (-4 < -2).',
          B: 'g(x) has minimum y = -2, which is greater (higher) than -4.',
          C: '-4 ≠ -2.',
          D: 'Both parabolas open upward and have minima.'
        },
        explain: 'f(x) minimum -4 is less than g(x) minimum -2.'
      },
      {
        num: 5, section: 'sec2', multi: false, kind: 'mc', graphOptions: true,
        prompt: 'Select the linear graph with: <strong>decreasing for all x, x-intercept at (4, 0), y-intercept at (0, 2)</strong>.',
        options: [
          { id: 'A', svg: { kind: 'linear', m: -0.5, b: 2, range: 5, points: [{x:4,y:0},{x:0,y:2}] } },
          { id: 'B', svg: { kind: 'linear', m: 0.5, b: -2, range: 5 } },
          { id: 'C', svg: { kind: 'linear', m: -2, b: 4, range: 5 } },
          { id: 'D', svg: { kind: 'linear', m: -0.5, b: -2, range: 5 } }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Line decreases through (0, 2) and (4, 0).',
          B: 'This line is increasing and crosses (0, -2).',
          C: 'You swapped the intercepts: (0, 4) and (2, 0) instead of (0, 2) and (4, 0).',
          D: 'This crosses (0, -2) and (-4, 0).'
        },
        explain: 'Line through (0, 2) and (4, 0) has slope -1/2 → Graph A.'
      },
      {
        num: 6, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Which equation represents a parabola with vertex <span class="math">(-4, 6)</span> and <span class="math">a = 1</span>?',
        options: [
          { id: 'A', html: '<span class="math">y = (x - 4)<sup>2</sup> + 6</span>' },
          { id: 'B', html: '<span class="math">y = (x + 4)<sup>2</sup> + 6</span>' },
          { id: 'C', html: '<span class="math">y = (x + 4)<sup>2</sup> - 6</span>' },
          { id: 'D', html: '<span class="math">y = (x + 6)<sup>2</sup> - 4</span>' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: '(x - 4)² shifts RIGHT to +4 instead of left to -4.',
          B: 'Correct! Left 4 is (x + 4) and up 6 is +6.',
          C: '-6 shifts down 6 instead of up 6.',
          D: 'You swapped h (-4) and k (6).'
        },
        explain: 'Vertex (-4, 6) gives y = (x + 4)² + 6.'
      },
      {
        num: 7, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'For what value of <span class="math">x</span> does the graphed curve have a <strong>relative minimum</strong>?',
        svgPrompt: { kind: 'poly', coeffs: [0.3, 0.3, -2.1, -0.5], range: 5 },
        options: [
          { id: 'A', html: '<span class="math">x &approx; -1.9</span>' },
          { id: 'B', html: '<span class="math">x &approx; 1.2</span>' },
          { id: 'C', html: '<span class="math">x &approx; -2.1</span>' },
          { id: 'D', html: '<span class="math">x = 0</span>' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'Near x = -1.9 is a hilltop (relative MAXIMUM), not a relative minimum.',
          B: 'Correct! The local valley (bottom turn) occurs near x = 1.2.',
          C: '-2.1 is the height (y-value) of the valley, not the x-value.',
          D: 'At x = 0 the curve is still descending toward the valley.'
        },
        explain: 'The local valley sits near x = 1.2.'
      },
      {
        num: 8, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'True or false: The connected curve <span class="math">y = x<sup>2</sup> - 3</span> shown below is <strong>discrete</strong>.',
        svgPrompt: { kind: 'parabola', a: 1, b: 0, c: -3, range: 5 },
        options: [
          { id: 'A', html: 'True' },
          { id: 'B', html: 'False' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'A smooth unbroken parabola has no gaps between points, so it is continuous, NOT discrete.',
          B: 'Correct! False—this unbroken curve is continuous.'
        },
        explain: 'Unbroken curves are continuous, so "discrete" is False.'
      },
      {
        num: 9, section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
        prompt: 'Select the graph of <span class="math">2y &le; 6x - 4</span>.',
        options: [
          { id: 'A', svg: { kind: 'linearIneq', m: 3, b: -2, dashed: false, shade: 'below', range: 5 } },
          { id: 'B', svg: { kind: 'linearIneq', m: 3, b: -2, dashed: true, shade: 'below', range: 5 } },
          { id: 'C', svg: { kind: 'linearIneq', m: 3, b: -2, dashed: false, shade: 'above', range: 5 } },
          { id: 'D', svg: { kind: 'linearIneq', m: 3, b: -4, dashed: false, shade: 'below', range: 5 } }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! y ≤ 3x - 2 has a solid line (≤), slope 3, y-intercept -2, and shades below.',
          B: '≤ includes the equal bar, so the boundary must be SOLID.',
          C: 'Test (0, 0): 0 ≤ -4 is FALSE, so shade BELOW (away from (0, 0)), not above.',
          D: 'Divide -4 by 2 as well (-4/2 = -2).'
        },
        explain: 'y ≤ 3x - 2 is solid and shaded below.'
      },
      {
        num: 10, section: 'sec2', multi: true, kind: 'mc',
        prompt: 'Which key features describe <span class="math">f(x) = -(x + 1)<sup>2</sup> + 4</span> shown below? Select all that apply.',
        svgPrompt: { kind: 'parabola', a: -1, b: -2, c: 3, range: 5, points: [{x:-1,y:4,color:'#4F46E5'}] },
        options: [
          { id: 'A', html: '<span class="math">f(x)</span> has x-intercepts at <span class="math">(-3, 0)</span> and <span class="math">(1, 0)</span>.' },
          { id: 'B', html: 'As <span class="math">x &rarr; -&infin;, f(x) &rarr; -&infin;</span> and as <span class="math">x &rarr; &infin;, f(x) &rarr; -&infin;</span>.' },
          { id: 'C', html: '<span class="math">f(x)</span> has a maximum value of <span class="math">-1</span>.' },
          { id: 'D', html: '<span class="math">f(x)</span> has a y-intercept at <span class="math">(0, 3)</span>.' },
          { id: 'E', html: '<span class="math">f(x)</span> has a maximum value of <span class="math">4</span>.' }
        ],
        ans: ['A', 'B', 'D', 'E'],
        optionFeedback: {
          A: 'Correct! Setting -(x + 1)² + 4 = 0 yields x = -3 and x = 1.',
          B: 'Correct! Opening downward sends both arms to -∞.',
          C: '-1 is the x-coordinate of the vertex; the maximum value is y = 4.',
          D: 'Correct! f(0) = -(1)² + 4 = 3 → (0, 3).',
          E: 'Correct! Peak height at (-1, 4) is y = 4.'
        },
        explain: 'x-intercepts (-3,0) and (1,0), both ends → -∞, y-int (0,3), and maximum value 4.'
      },
      {
        num: 11, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'What type of symmetry does the cubic graph below exhibit?',
        svgPrompt: { kind: 'poly', coeffs: [-0.35, 0, 1.4, 0], range: 5 },
        options: [
          { id: 'A', html: 'odd symmetry (point symmetry)' },
          { id: 'B', html: 'even symmetry (line symmetry)' },
          { id: 'C', html: 'Both odd and even' },
          { id: 'D', html: 'No symmetry' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Rotating 180° around (0, 0) maps the graph onto itself.',
          B: 'Folding across the y-axis flips the peaks upside down, so it is not even.',
          C: 'Only f(x) = 0 has both symmetries.',
          D: 'Every point (x, y) pairs with (-x, -y) across the origin.'
        },
        explain: '180° rotational symmetry around (0, 0) is odd symmetry.'
      },
      {
        num: 12, section: 'sec3', multi: true, kind: 'mc',
        prompt: 'Select ALL points contained in the shaded region of <span class="math">5x + 10 &gt; 2y</span>.',
        options: [
          { id: 'A', html: '(0, 0)' },
          { id: 'B', html: '(-2, 0)' },
          { id: 'C', html: '(1, 4)' },
          { id: 'D', html: '(-4, 2)' },
          { id: 'E', html: '(0, 6)' }
        ],
        ans: ['A', 'C'],
        optionFeedback: {
          A: 'Correct! 5(0) + 10 > 2(0) gives 10 > 0 (TRUE).',
          B: 'At (-2, 0): 0 > 0 is FALSE (strict > excludes boundary points).',
          C: 'Correct! 5(1) + 10 > 2(4) gives 15 > 8 (TRUE).',
          D: 'At (-4, 2): -20 + 10 > 4 gives -10 > 4 (FALSE).',
          E: 'At (0, 6): 10 > 12 is FALSE.'
        },
        explain: 'Only (0, 0) and (1, 4) satisfy 5x + 10 > 2y.'
      },
      {
        num: 13, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Find the Domain and Range of the upward ray starting at closed point <span class="math">(2, -3)</span> and passing through <span class="math">(5, 3)</span>.',
        options: [
          { id: 'A', html: 'Domain: <span class="math">{x | x &ge; 2}</span>, <span class="math">[2, &infin;)</span>; Range: <span class="math">{y | y &ge; -3}</span>, <span class="math">[-3, &infin;)</span>' },
          { id: 'B', html: 'Domain: <span class="math">{x | x &isin; &#8477;}</span>, <span class="math">(-&infin;, &infin;)</span>; Range: <span class="math">{y | y &isin; &#8477;}</span>, <span class="math">(-&infin;, &infin;)</span>' },
          { id: 'C', html: 'Domain: <span class="math">{x | x &ge; -3}</span>, <span class="math">[-3, &infin;)</span>; Range: <span class="math">{y | y &ge; 2}</span>, <span class="math">[2, &infin;)</span>' },
          { id: 'D', html: 'Domain: <span class="math">{x | x &gt; 2}</span>, <span class="math">(2, &infin;)</span>; Range: <span class="math">{y | y &gt; -3}</span>, <span class="math">(-3, &infin;)</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! The ray begins at closed endpoint (2, -3) and continues right and up forever.',
          B: 'A ray has a starting endpoint, so it does not extend to -∞.',
          C: 'You swapped Domain (x ≥ 2) and Range (y ≥ -3)!',
          D: 'Because the endpoint (2, -3) is CLOSED, use ≥ and brackets [ ].'
        },
        explain: 'Closed endpoint (2, -3) going right and up gives Domain [2, ∞) and Range [-3, ∞).'
      },
      {
        num: 14, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'A student plots the number of bicycles rented vs. daily profit for 1, 2, 3, 4, and 5 bicycles as separate points. Is this graph discrete or continuous?',
        options: [
          { id: 'A', html: 'Discrete' },
          { id: 'B', html: 'Continuous' },
          { id: 'C', html: 'Both discrete and continuous' },
          { id: 'D', html: 'Neither discrete nor continuous' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Whole-number counts plotted as separate dots are discrete.',
          B: 'Continuous graphs allow fractional inputs and unbroken lines.',
          C: 'Separate points cannot be continuous.',
          D: 'Separate points are discrete.'
        },
        explain: 'Countable whole-number bike rentals form a discrete graph.'
      },
      {
        num: 15, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Describe the translation from <span class="math">y = x<sup>2</sup></span> to <span class="math">y = (x - 8)<sup>2</sup></span>.',
        options: [
          { id: 'A', html: 'right 8 units' },
          { id: 'B', html: 'left 8 units' },
          { id: 'C', html: 'up 8 units' },
          { id: 'D', html: 'down 8 units' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Subtracting 8 inside (x - 8)² shifts RIGHT 8 units.',
          B: 'Left 8 would be (x + 8)².',
          C: 'Up 8 would be x² + 8.',
          D: 'Down 8 would be x² - 8.'
        },
        explain: '(x - 8)² shifts the parent parabola right 8 units.'
      },
      {
        num: 16, section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
        prompt: 'Select the graph of <span class="math">h(x) = { 2 if x &le; -1;  -x + 3 if x &gt; 1 }</span>.',
        options: [
          {
            id: 'A',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: 0, b: 2, xMin: -5, xMax: -1, closedEnd: true },
                { m: -1, b: 3, xMin: 1, xMax: 5, openStart: true }
              ]
            }
          },
          {
            id: 'B',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: 0, b: 2, xMin: -5, xMax: -1, openEnd: true },
                { m: -1, b: 3, xMin: 1, xMax: 5, closedStart: true }
              ]
            }
          },
          {
            id: 'C',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: 0, b: -2, xMin: -5, xMax: -1, closedEnd: true },
                { m: -1, b: 3, xMin: 1, xMax: 5, openStart: true }
              ]
            }
          },
          {
            id: 'D',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: 0, b: 2, xMin: -5, xMax: -1, closedEnd: true },
                { m: 1, b: 1, xMin: 1, xMax: 5, openStart: true }
              ]
            }
          }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Closed dot at (-1, 2) extending left, and open dot at (1, 2) sloping down with slope -1.',
          B: 'Open and closed circles are swapped! x ≤ -1 is closed; x > 1 is open.',
          C: 'The left constant piece should be at y = +2, not y = -2.',
          D: 'The right line should have slope -1 (-x + 3), not +1.'
        },
        explain: 'Closed dot at (-1, 2) left; open dot at (1, 2) with slope -1 right.'
      },
      {
        num: 17, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Describe the end behavior of <span class="math">f(x) = 0.25x<sup>3</sup> - 1.5x</span>.',
        svgPrompt: { kind: 'poly', coeffs: [0.35, 0, -1.4, 0], range: 5 },
        options: [
          { id: 'A', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; &infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; -&infin;</span>' },
          { id: 'B', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; -&infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; &infin;</span>' },
          { id: 'C', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; -&infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; -&infin;</span>' },
          { id: 'D', html: 'As <span class="math">x &rarr; -&infin;, y &rarr; &infin;</span> and as <span class="math">x &rarr; &infin;, y &rarr; &infin;</span>' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'You reversed the left and right ends.',
          B: 'Correct! Left arrow falls to -∞; right arrow rises to +∞.',
          C: 'Right arrow points UP (+∞), not down.',
          D: 'Left arrow points DOWN (-∞), not up.'
        },
        explain: 'As x → -∞, y → -∞ and as x → ∞, y → ∞.'
      },
      {
        num: 18, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Describe ALL transformations of <span class="math">f(x) = |x|</span> to produce <span class="math">g(x) = 5|x + 3| - 6</span>.',
        options: [
          { id: 'A', html: 'Vertical stretch by 5, left 3, down 6' },
          { id: 'B', html: 'Vertical stretch by 5, right 3, down 6' },
          { id: 'C', html: 'Reflect over x-axis, stretch by 5, left 3, down 6' },
          { id: 'D', html: 'Vertical shrink by 5, left 3, up 6' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Factor 5 stretches vertically, (x + 3) shifts left 3, and -6 shifts down 6.',
          B: '(x + 3) shifts LEFT 3, not right 3.',
          C: 'Leading 5 is positive, so there is no reflection across the x-axis.',
          D: '5 > 1 is a stretch (not shrink), and -6 shifts down (not up).'
        },
        explain: 'Vertical stretch by 5, left 3, down 6.'
      },
      {
        num: 19, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'For <span class="math">f(x) = -(x + 3)<sup>2</sup> + 1</span> (vertex <span class="math">(-3, 1)</span>), identify its <strong>Range</strong> and <strong>decreasing interval</strong>.',
        options: [
          { id: 'A', html: 'Range: <span class="math">(-&infin;, 1]</span>; Decreasing: <span class="math">(-3, &infin;)</span>' },
          { id: 'B', html: 'Range: <span class="math">[1, &infin;)</span>; Decreasing: <span class="math">(-&infin;, -3)</span>' },
          { id: 'C', html: 'Range: <span class="math">(-&infin;, -3]</span>; Decreasing: <span class="math">(1, &infin;)</span>' },
          { id: 'D', html: 'Range: <span class="math">(-&infin;, 1]</span>; Decreasing: <span class="math">(-&infin;, -3)</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Opens downward from peak y = 1 ((-∞, 1]) and decreases to the right of x = -3 ((-3, ∞)).',
          B: 'Since a = -1 < 0 opens downward, Range goes down from 1 ((-∞, 1]).',
          C: 'You swapped x = -3 and y = 1.',
          D: 'To the left of x = -3, a downward parabola is INCREASING up toward the peak.'
        },
        explain: 'Range (-∞, 1]; decreasing on (-3, ∞).'
      },
      {
        num: 20, section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
        prompt: 'Select the graph of <span class="math">f(x) = { x + 3 if x &lt; -1;  -' + frac('1', '2') + 'x + 1 if x &ge; 2 }</span>.',
        options: [
          {
            id: 'A',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: 1, b: 3, xMin: -5, xMax: -1, openEnd: true },
                { m: -0.5, b: 1, xMin: 2, xMax: 5, closedStart: true }
              ]
            }
          },
          {
            id: 'B',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: 1, b: 3, xMin: -5, xMax: -1, closedEnd: true },
                { m: -0.5, b: 1, xMin: 2, xMax: 5, openStart: true }
              ]
            }
          },
          {
            id: 'C',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: -1, b: 1, xMin: -5, xMax: -1, openEnd: true },
                { m: -0.5, b: 1, xMin: 2, xMax: 5, closedStart: true }
              ]
            }
          },
          {
            id: 'D',
            svg: {
              kind: 'piecewise', range: 5,
              pieces: [
                { m: 1, b: 3, xMin: -5, xMax: -1, openEnd: true },
                { m: 0.5, b: -1, xMin: 2, xMax: 5, closedStart: true }
              ]
            }
          }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! x + 3 ends with an OPEN dot at (-1, 2) with slope +1, and -½x + 1 starts with a CLOSED dot at (2, 0) with slope -½.',
          B: 'Open and closed circles are swapped!',
          C: 'The left branch has wrong slope (-1 instead of +1).',
          D: 'The right branch slopes upward (+½) instead of downward (-½).'
        },
        explain: 'Open dot at (-1, 2) with slope 1 left; closed dot at (2, 0) with slope -1/2 right.'
      }
    ]
  }
};

  return MOD1;
})();

const MOD2 = (() => {
// Module 2: Linear Equations, Inequalities, and Systems
// 100% original questions modeled on Mod 2 skills (ZERO verbatim overlap with Algebra 2 - Mod 2.pdf)
// Every MC / multi-select item includes error-derived distractors and prepared optionFeedback pointers.

const frac = (n, d) => `<span class="frac"><span>${n}</span><span>${d}</span></span>`;
const MOD2 = {
  id: 'mod2',
  number: 2,
  title: 'Module 2: Linear Equations, Inequalities & Systems',
  shortTitle: 'Linear Eq & Systems',
  subtitle: 'Multi-step equations & inequalities, literal formulas, absolute value, linear forms, modeling, 2×2 & 3×3 systems, and systems of inequalities.',
  topTraps: [
    { title: 'Dividing Inequality by Negative', desc: 'Flip <, >, ≤, ≥ whenever you multiply or divide both sides by a negative number.' },
    { title: 'Isolate |Expression| First', desc: 'Get |ax + b| completely alone BEFORE splitting into + and - cases—and check for extraneous roots!' },
    { title: 'Integer Standard Form Ax + By = C', desc: 'Clear all fractions and make sure A, B, C are integers (usually A > 0).' },
    { title: 'Point-Slope Sign Flip', desc: 'In y - y₁ = m(x - x₁), subtracting a negative point (-2, -5) becomes (x + 2) and (y + 5).' },
    { title: '3×3 & Systems Shading', desc: 'Test a point inside the overlap region in BOTH inequalities before choosing a graph.' }
  ],
  checklistItems: [
    'Distribute negatives accurately and flip inequality signs when dividing by negatives',
    'Isolate |expression| before writing Case 1 (+) and Case 2 (-) equations or inequalities',
    'Convert smoothly between Standard Form, Slope-Intercept Form, and Point-Slope Form',
    'Solve 2×2 and 3×3 systems by substitution/elimination and check break-even problems',
    'Graph systems of linear inequalities and identify overlapping shaded regions'
  ],
  sections: [
    {
      id: 'sec1',
      title: '01 · Equations, Inequalities, Formulas & Absolute Value',
      subtitle: 'Solve multi-step equations, literal formulas, and absolute value equations/inequalities.',
      concepts: [
        { id: 'c1_eq', label: '1. Equations & Inequalities', manipId: 'm2_eq', qIds: ['m2p1_1', 'm2p1_2', 'm2p1_3'] },
        { id: 'c1_lit', label: '2. Literal Formulas', manipId: 'm2_literal', qIds: ['m2p1_4', 'm2p1_5'] },
        { id: 'c1_abs', label: '3. Absolute Value & Tolerance', manipId: 'm2_abs', qIds: ['m2p1_6', 'm2p1_7', 'm2p1_8'] }
      ],
      practice: [
        {
          id: 'm2p1_1', tag: 'Multi-Step Linear Equation',
          prompt: 'Solve <span class="math">3(4x - 2) - 2(3x + 5) = 20</span>.',
          type: 'multi_input',
          fields: [{ key: 'x', label: 'x =', placeholder: '6', ans: 6 }],
          hint: 'Distribute: 12x - 6 - 6x - 10 = 20 → 6x - 16 = 20 → 6x = 36.',
          explain: '12x - 6 - 6x - 10 = 20 → 6x = 36 → x = 6.'
        },
        {
          id: 'm2p1_2', tag: 'Flipping Inequality Sign',
          prompt: 'Solve <span class="math">-4(x - 3) &ge; 20</span>.',
          type: 'multi_input',
          fields: [
            { key: 'sign', label: 'Inequality direction', kind: 'select', options: ['', 'x ≤', 'x ≥'], ans: 'x ≤' },
            { key: 'val', label: 'Boundary value', placeholder: '-2', ans: -2 }
          ],
          hint: 'Divide both sides by -4 and FLIP ≥ to ≤: x - 3 ≤ -5 → x ≤ -2.',
          explain: 'Dividing by -4 flips ≥ to ≤, giving x - 3 ≤ -5 → x ≤ -2.'
        },
        {
          id: 'm2p1_3', tag: 'Ordering Inequality Steps',
          prompt: 'To solve <span class="math">3(x + 2) - 7x &gt; 22</span>, enter the simplified coefficient of x and final boundary.',
          type: 'multi_input',
          fields: [
            { key: 'coeff', label: 'Combined x coeff (3x - 7x)', placeholder: '-4', ans: -4 },
            { key: 'bound', label: 'Final x < ___', placeholder: '-4', ans: -4 }
          ],
          hint: '3x + 6 - 7x > 22 → -4x + 6 > 22 → -4x > 16 → x < -4.',
          explain: '3x - 7x = -4x; -4x > 16 divides by -4 and flips to x < -4.'
        },
        {
          id: 'm2p1_4', tag: 'Literal Geometry Formula',
          prompt: 'The surface area of a cylinder without top is <span class="math">S = r<sup>2</sup> + 2rh</span>. Solve for <span class="math">h</span> when <span class="math">r = 4</span>.',
          type: 'multi_input',
          fields: [
            { key: 'r2', label: 'r² =', placeholder: '16', ans: 16 },
            { key: 'denom', label: 'Denominator (2r) =', placeholder: '8', ans: 8 },
            { key: 'expr', label: 'Formula for h', kind: 'select', options: ['', '(S - 16)/8', '(S + 16)/8', 'S - 16/8'], ans: '(S - 16)/8' }
          ],
          hint: 'Plug in r = 4: S = 16 + 8h → subtract 16: S - 16 = 8h → divide by 8.',
          explain: 'h = (S - 16) / 8.'
        },
        {
          id: 'm2p1_5', tag: 'Absolute Value Two Cases',
          prompt: 'Isolate <span class="math">|x - 4|</span> in <span class="math">3|x - 4| + 6 = 2x + 12</span> (divide by 3 after isolating).',
          type: 'multi_input',
          fields: [
            { key: 'c1', label: 'Case 1: x - 4 =', kind: 'select', options: ['', '(2/3)x + 2', '(2/3)x + 6', '-(2/3)x - 2'], ans: '(2/3)x + 2' },
            { key: 'c2', label: 'Case 2: x - 4 =', kind: 'select', options: ['', '-(2/3)x - 2', '-(2/3)x + 2', '(2/3)x - 2'], ans: '-(2/3)x - 2' }
          ],
          hint: 'Subtract 6 → 3|x - 4| = 2x + 6 → divide by 3 → |x - 4| = (2/3)x + 2.',
          explain: '|x - 4| = (2/3)x + 2 splits into +(2/3)x + 2 and -(2/3)x - 2.'
        },
        {
          id: 'm2p1_6', tag: 'Tolerance Word Problem',
          prompt: 'A machined bolt should be <span class="math">42 mm</span> long, varying by up to <span class="math">1.5 mm</span>. Enter the min and max acceptable lengths.',
          type: 'multi_input',
          fields: [
            { key: 'min', label: 'Min (mm)', placeholder: '40.5', ans: 40.5 },
            { key: 'max', label: 'Max (mm)', placeholder: '43.5', ans: 43.5 }
          ],
          hint: '42 - 1.5 ≤ x ≤ 42 + 1.5.',
          explain: 'Acceptable range is 40.5 ≤ x ≤ 43.5.'
        },
        {
          id: 'm2p1_7', tag: 'Absolute Value Inequality',
          prompt: 'Solve <span class="math">|3x + 6| - 2 &gt; 7</span>.',
          type: 'multi_input',
          fields: [
            { key: 'type', label: 'Compound type', kind: 'select', options: ['', 'OR (outside)', 'AND (between)'], ans: 'OR (outside)' },
            { key: 'left', label: 'x < ___', placeholder: '-5', ans: -5 },
            { key: 'right', label: 'x > ___', placeholder: '1', ans: 1 }
          ],
          hint: 'Isolate |3x + 6| > 9 → 3x + 6 < -9 (x < -5) OR 3x + 6 > 9 (x > 1).',
          explain: 'GreatOR (>) gives x < -5 or x > 1.'
        },
        {
          id: 'm2p1_8', tag: 'Check Extraneous Absolute Value',
          prompt: 'For <span class="math">|x - 2| = 3x - 10</span>, test the two candidate roots <span class="math">x = 4</span> and <span class="math">x = 3</span>. Which is valid?',
          type: 'multi_input',
          fields: [
            { key: 'valid', label: 'Valid solution(s)', kind: 'select', options: ['', 'x = 4 only', 'x = 3 only', 'Both 4 and 3', 'No solution'], ans: 'x = 4 only' }
          ],
          hint: 'Check x = 3: |3 - 2| = 1, while 3(3) - 10 = -1 (1 ≠ -1!). Check x = 4: |4 - 2| = 2 and 3(4) - 10 = 2.',
          explain: 'x = 3 is extraneous because |3 - 2| = 1 ≠ -1; only x = 4 works.'
        }
      ],
      quiz: [
        {
          id: 'm2q1_1', multi: false, kind: 'mc',
          prompt: 'Solve <span class="math">3(5x - 1) - 4(2x + 3) = 27</span>.',
          options: [
            { id: 'A', html: '<span class="math">x = 6</span>' },
            { id: 'B', html: '<span class="math">x = ' + frac('18', '7') + '</span>' },
            { id: 'C', html: '<span class="math">x = ' + frac('36', '7') + '</span>' },
            { id: 'D', html: '<span class="math">x = 3</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! 15x - 3 - 8x - 12 = 27 → 7x - 15 = 27 → 7x = 42 → x = 6.',
            B: 'Sign error distributing -4: -4(+3) = -12, not +12! Using +12 gives 7x + 9 = 27 → 18/7.',
            C: 'You forgot to distribute -4 to +3 (or -3), getting -6 instead of -15.',
            D: 'You subtracted 15 from 27 instead of adding 15 to 27.'
          },
          explain: '15x - 3 - 8x - 12 = 27 → 7x - 15 = 27 → 7x = 42 → x = 6.'
        },
        {
          id: 'm2q1_2', multi: false, kind: 'mc',
          prompt: 'Solve <span class="math">-3(x + 4) &ge; -18</span>.',
          options: [
            { id: 'A', html: '<span class="math">x &ge; 2</span>' },
            { id: 'B', html: '<span class="math">x &le; 2</span>' },
            { id: 'C', html: '<span class="math">x &le; -10</span>' },
            { id: 'D', html: '<span class="math">x &ge; -10</span>' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'You forgot to flip the inequality sign ≥ to ≤ when dividing both sides by -3!',
            B: 'Correct! Dividing by -3 flips ≥ to ≤: x + 4 ≤ 6 → x ≤ 2.',
            C: 'You forgot to distribute -3 to +4 (-12), or subtracted 4 from -6 instead of +6.',
            D: 'Two errors: forgot to flip ≥ when dividing by -3 AND got the wrong right-side sign.'
          },
          explain: 'Divide by -3 and flip sign: x + 4 ≤ 6 → x ≤ 2.'
        },
        {
          id: 'm2q1_3', multi: false, kind: 'mc',
          prompt: 'The surface area of a box with square base is <span class="math">A = 2s<sup>2</sup> + 4sh</span>. Solve for <span class="math">h</span> when <span class="math">s = 3</span>.',
          options: [
            { id: 'A', html: '<span class="math">h = ' + frac('A - 18', '12') + '</span>' },
            { id: 'B', html: '<span class="math">h = ' + frac('A + 18', '12') + '</span>' },
            { id: 'C', html: '<span class="math">h = ' + frac('A - 9', '12') + '</span>' },
            { id: 'D', html: '<span class="math">h = ' + frac('A - 18', '4') + '</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Substitute s = 3: A = 2(9) + 4(3)h = 18 + 12h → h = (A - 18)/12.',
            B: 'To move +18 to the other side, subtract 18 (A - 18), do not add 18.',
            C: 'You forgot the factor of 2 in 2s² = 2(3²) = 18.',
            D: 'Remember to plug s = 3 into 4sh as well: 4(3)h = 12h, not 4h.'
          },
          explain: 'A = 18 + 12h → A - 18 = 12h → h = (A - 18)/12.'
        },
        {
          id: 'm2q1_4', multi: false, kind: 'mc',
          prompt: 'Which step order correctly solves <span class="math">4(x - 2) - 7x &gt; 10</span>?',
          options: [
            { id: 'A', html: '<span class="math">4x - 8 - 7x &gt; 10 &rarr; -3x - 8 &gt; 10 &rarr; -3x &gt; 18 &rarr; x &lt; -6</span>' },
            { id: 'B', html: '<span class="math">4x - 8 - 7x &gt; 10 &rarr; -3x - 8 &gt; 10 &rarr; -3x &gt; 18 &rarr; x &gt; -6</span>' },
            { id: 'C', html: '<span class="math">4x - 2 - 7x &gt; 10 &rarr; -3x - 2 &gt; 10 &rarr; -3x &gt; 12 &rarr; x &lt; -4</span>' },
            { id: 'D', html: '<span class="math">4x - 8 - 7x &gt; 10 &rarr; -3x - 8 &gt; 10 &rarr; -3x &gt; 2 &rarr; x &lt; -2/3</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Distribute 4, combine like terms (-3x), add 8 (18), and divide by -3 flipping > to <.',
            B: 'In the final step, dividing by -3 MUST flip > to <.',
            C: 'You forgot to multiply 4 by -2 when distributing 4(x - 2).',
            D: 'To undo -8, ADD 8 to 10 (giving 18), do not subtract 8 (giving 2).'
          },
          explain: '4x - 8 - 7x > 10 → -3x > 18 → x < -6.'
        },
        {
          id: 'm2q1_5', multi: true, kind: 'mc',
          prompt: 'Choose <strong>EXACTLY 2</strong> equations below that can be used to solve <span class="math">3|x - 2| + 3 = 6x - 9</span>.',
          options: [
            { id: 'A', html: '<span class="math">x - 2 = 2x - 4</span>' },
            { id: 'B', html: '<span class="math">x - 2 = -2x + 4</span>' },
            { id: 'C', html: '<span class="math">x - 2 = -2x - 4</span>' },
            { id: 'D', html: '<span class="math">x + 2 = 2x - 4</span>' },
            { id: 'E', html: '<span class="math">x - 2 = 2x + 4</span>' }
          ],
          ans: ['A', 'B'],
          optionFeedback: {
            A: 'Correct! Isolating |x - 2| gives 3|x - 2| = 6x - 12 → |x - 2| = 2x - 4, so Case 1 is x - 2 = 2x - 4.',
            B: 'Correct! Case 2 negates the ENTIRE right side: x - 2 = -(2x - 4) = -2x + 4.',
            C: 'When negating (2x - 4), distribute the negative to BOTH terms: -(-4) = +4, not -4.',
            D: 'Do not change the sign inside the absolute value bars (x - 2 stays x - 2).',
            E: 'Check isolating first: -9 - 3 = -12, and -12 / 3 = -4, not +4.'
          },
          explain: '3|x - 2| = 6x - 12 → |x - 2| = 2x - 4, giving x - 2 = 2x - 4 and x - 2 = -2x + 4.'
        },
        {
          id: 'm2q1_6', multi: false, kind: 'mc',
          prompt: 'Solve <span class="math">2|x - 5| + 4 = 3x - 2</span>. Round to the nearest hundredth if needed.',
          options: [
            { id: 'A', html: '<span class="math">x = ' + frac('16', '5') + ' (3.2)</span> and <span class="math">x = -4</span>' },
            { id: 'B', html: '<span class="math">x = 3.2</span> only' },
            { id: 'C', html: '<span class="math">x = -4</span> only' },
            { id: 'D', html: '<span class="math">x = 3.2</span> and <span class="math">x = 4</span>' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'Check for extraneous roots! Plugging x = -4 into 3x - 2 gives -14, while 2|-4 - 5| + 4 = 22 (22 ≠ -14)!',
            B: 'Correct! Case 1: 2x - 6 = 3x - 2 → x = -4 (extraneous!). Case 2: -2x + 14 = 3x - 2 → 5x = 16 → x = 3.2 (checks: 2|3.2-5|+4 = 7.6 and 3(3.2)-2 = 7.6).',
            C: 'x = -4 is the EXTRANEOUS solution; x = 3.2 is the valid one.',
            D: 'Check the sign on Case 1: 2x - 10 + 4 = 3x - 2 → -6 + 2 = x → x = -4, not +4.'
          },
          explain: 'Only x = 3.2 checks in the original equation (x = -4 gives 22 = -14, extraneous).'
        },
        {
          id: 'm2q1_7', multi: false, kind: 'mc',
          prompt: '<strong>PACKAGING:</strong> A cereal box is labeled 450 grams, and actual weight <span class="math">x</span> may vary by at most 12 grams. Write the acceptable range in set-builder notation.',
          options: [
            { id: 'A', html: '<span class="math">{x | 438 &le; x &le; 462}</span>' },
            { id: 'B', html: '<span class="math">{x | 438 &lt; x &lt; 462}</span>' },
            { id: 'C', html: '<span class="math">{x | x &le; 438 or x &ge; 462}</span>' },
            { id: 'D', html: '<span class="math">{x | 444 &le; x &le; 456}</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! 450 - 12 = 438 and 450 + 12 = 462, inclusive ("at most" means ≤).',
            B: '"At most 12 grams" includes 12 grams, so use ≤ instead of <.',
            C: 'Weight stays WITHIN 12 grams of 450 (between 438 and 462), not outside.',
            D: 'Do not divide the tolerance 12 by 2—it varies by up to 12 in BOTH directions.'
          },
          explain: '|x - 450| ≤ 12 gives 438 ≤ x ≤ 462.'
        },
        {
          id: 'm2q1_8', multi: false, kind: 'mc',
          prompt: 'Solve <span class="math">|2x + 4| - 3 &gt; 5</span> and identify its number-line graph.',
          options: [
            { id: 'A', html: '<span class="math">x &lt; -6 or x &gt; 2</span> (open circles at -6 and 2, arrows outward)' },
            { id: 'B', html: '<span class="math">-6 &lt; x &lt; 2</span> (open circles, shaded between)' },
            { id: 'C', html: '<span class="math">x &le; -6 or x &ge; 2</span> (closed circles, arrows outward)' },
            { id: 'D', html: '<span class="math">x &lt; -2 or x &gt; 6</span> (open circles, arrows outward)' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! |2x + 4| > 8 → 2x + 4 < -8 (x < -6) or 2x + 4 > 8 (x > 2), open circles because of strict >.',
            B: 'Greater-than (> "greatOR") splits into two outward rays (OR), not an inward segment (AND).',
            C: 'Strict > requires OPEN circles, not closed circles.',
            D: 'Sign error solving 2x + 4 < -8 and 2x + 4 > 8 (subtract 4, don’t add 4).'
          },
          explain: '|2x + 4| > 8 gives x < -6 or x > 2 with open endpoints.'
        },
        {
          id: 'm2q1_9', multi: false, kind: 'mc',
          prompt: 'Solve <span class="math">|3x - 3| + 2 &le; 11</span>.',
          options: [
            { id: 'A', html: '<span class="math">-2 &le; x &le; 4</span>' },
            { id: 'B', html: '<span class="math">x &le; -2 or x &ge; 4</span>' },
            { id: 'C', html: '<span class="math">-2 &lt; x &lt; 4</span>' },
            { id: 'D', html: '<span class="math">-4 &le; x &le; 2</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! |3x - 3| ≤ 9 → -9 ≤ 3x - 3 ≤ 9 → -6 ≤ 3x ≤ 12 → -2 ≤ x ≤ 4.',
            B: 'Less-than-or-equal (≤ "less thAND") gives values BETWEEN -2 and 4, not outside.',
            C: '≤ includes the endpoints, so keep ≤.',
            D: 'Sign error adding +3 across the compound inequality.'
          },
          explain: '|3x - 3| ≤ 9 solves to -2 ≤ x ≤ 4.'
        },
        {
          id: 'm2q1_10', multi: false, kind: 'mc',
          prompt: 'Solve the formula <span class="math">P = 2L + 2W</span> for <span class="math">W</span> when <span class="math">L = 7</span>.',
          options: [
            { id: 'A', html: '<span class="math">W = ' + frac('P - 14', '2') + '</span>' },
            { id: 'B', html: '<span class="math">W = ' + frac('P - 7', '2') + '</span>' },
            { id: 'C', html: '<span class="math">W = P - 14</span>' },
            { id: 'D', html: '<span class="math">W = ' + frac('P + 14', '2') + '</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! P = 14 + 2W → P - 14 = 2W → W = (P - 14)/2.',
            B: 'You forgot to multiply L = 7 by 2 (2L = 14, not 7).',
            C: 'You still need to divide by 2 to isolate W.',
            D: 'Subtract 14 from both sides, do not add.'
          },
          explain: 'P = 14 + 2W → W = (P - 14)/2.'
        }
      ]
    },
    {
      id: 'sec2',
      title: '02 · Linear Forms, Slope & Modeling',
      subtitle: 'Standard form, slope-intercept, point-slope, and modeling linear data.',
      concepts: [
        { id: 'c2_forms', label: '1. Standard & Slope-Int', manipId: 'm2_forms', qIds: ['m2p2_1', 'm2p2_2'] },
        { id: 'c2_pts', label: '2. Point-Slope & Models', manipId: 'm2_linebuilder', qIds: ['m2p2_3', 'm2p2_4', 'm2p2_5'] }
      ],
      practice: [
        {
          id: 'm2p2_1', tag: 'Standard Form (Integer Coeffs)',
          prompt: 'Rewrite <span class="math">y - ' + frac('3', '4') + 'x = 5</span> in integer Standard Form <span class="math">Ax + By = C</span> with <span class="math">A &gt; 0</span>.',
          type: 'multi_input',
          fields: [
            { key: 'A', label: 'A', placeholder: '3', ans: 3 },
            { key: 'B', label: 'B', placeholder: '-4', ans: -4 },
            { key: 'C', label: 'C', placeholder: '-20', ans: -20 }
          ],
          hint: 'Multiply everything by 4: 4y - 3x = 20 → -3x + 4y = 20 → multiply by -1 so A > 0: 3x - 4y = -20.',
          explain: '3x - 4y = -20 has integer coefficients and A = 3 > 0.'
        },
        {
          id: 'm2p2_2', tag: 'Standard → Slope-Intercept',
          prompt: 'Rewrite <span class="math">4x - 5y = 15</span> in slope-intercept form <span class="math">y = mx + b</span>.',
          type: 'multi_input',
          fields: [
            { key: 'm', label: 'Slope m', placeholder: '4/5', ans: 0.8, tol: 0.02 },
            { key: 'b', label: 'y-int b', placeholder: '-3', ans: -3 }
          ],
          hint: '-5y = -4x + 15 → divide by -5 → y = (4/5)x - 3.',
          explain: 'm = 4/5 and b = -3.'
        },
        {
          id: 'm2p2_3', tag: 'Point-Slope from Two Points',
          prompt: 'Find the slope of the line through <span class="math">(-2, 3)</span> and <span class="math">(4, -1)</span>.',
          type: 'multi_input',
          fields: [
            { key: 'm', label: 'Slope m', placeholder: '-2/3', ans: -2/3, tol: 0.02 }
          ],
          hint: 'm = (-1 - 3) / (4 - (-2)) = -4 / 6 = -2/3.',
          explain: 'Slope is -2/3.'
        },
        {
          id: 'm2p2_4', tag: 'Contextual Linear Model',
          prompt: 'A drone is at 140 ft after 2 sec and 60 ft after 6 sec (constant rate). Find its rate of descent and starting height at <span class="math">t = 0</span>.',
          type: 'multi_input',
          fields: [
            { key: 'm', label: 'Slope (ft/sec)', placeholder: '-20', ans: -20 },
            { key: 'b', label: 'Height at t = 0', placeholder: '180', ans: 180 }
          ],
          hint: 'm = (60 - 140)/(6 - 2) = -80/4 = -20. Then 140 = -20(2) + b → b = 180.',
          explain: 'h(t) = -20t + 180.'
        },
        {
          id: 'm2p2_5', tag: 'Match Equivalent Line Equations',
          prompt: 'Which equations pass through BOTH <span class="math">(1, 5)</span> and <span class="math">(3, -1)</span>? Pick YES or NO.',
          type: 'choice_grid',
          choices: [
            { letter: 'A', eq: 'y = -3x + 8', ans: 'YES' },
            { letter: 'B', eq: 'y - 5 = -3(x - 1)', ans: 'YES' },
            { letter: 'C', eq: '3x + y = 8', ans: 'YES' },
            { letter: 'D', eq: 'y + 1 = 3(x - 3)', ans: 'NO' }
          ],
          hint: 'Slope is (-1 - 5)/(3 - 1) = -3. Plug (1, 5) and (3, -1) into each.',
          explain: 'A, B, and C represent y = -3x + 8; D has slope +3.'
        }
      ],
      quiz: [
        {
          id: 'm2q2_1', multi: false, kind: 'mc',
          prompt: 'Which represents <span class="math">y - ' + frac('3', '5') + 'x = 4</span> in Standard Form <span class="math">Ax + By = C</span>?',
          options: [
            { id: 'A', html: '<span class="math">3x - 5y = -20</span>' },
            { id: 'B', html: '<span class="math">-3x + 5y = -20</span>' },
            { id: 'C', html: '<span class="math">3x - 5y = 4</span>' },
            { id: 'D', html: '<span class="math">-' + frac('3', '5') + 'x + y = 4</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Multiplying by 5 gives -3x + 5y = 20, and multiplying by -1 makes A positive: 3x - 5y = -20.',
            B: 'Sign error on the right side: if you keep -3x + 5y, the right side stays +20, not -20.',
            C: 'You multiplied the left side by 5, but forgot to multiply 4 on the right side by 5!',
            D: 'Standard form requires integer coefficients (no fractions).'
          },
          explain: 'Multiply by -5 to clear the fraction and make A > 0: 3x - 5y = -20.'
        },
        {
          id: 'm2q2_2', multi: false, kind: 'mc',
          prompt: 'Write <span class="math">5x - 2y = 12</span> in slope-intercept form.',
          options: [
            { id: 'A', html: '<span class="math">y = ' + frac('5', '2') + 'x - 6</span>' },
            { id: 'B', html: '<span class="math">y = -' + frac('5', '2') + 'x - 6</span>' },
            { id: 'C', html: '<span class="math">y = ' + frac('5', '2') + 'x + 6</span>' },
            { id: 'D', html: '<span class="math">y = ' + frac('2', '5') + 'x - 6</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! -2y = -5x + 12 → divide by -2 → y = (5/2)x - 6.',
            B: 'Sign error dividing -5x by -2: negatives cancel to +5/2!',
            C: 'Sign error dividing +12 by -2: +12 / -2 = -6, not +6.',
            D: 'You inverted the slope fraction (2/5 instead of 5/2).'
          },
          explain: '-2y = -5x + 12 → y = (5/2)x - 6.'
        },
        {
          id: 'm2q2_3', multi: true, kind: 'mc',
          prompt: 'Select ALL equations that model the line passing through <span class="math">(-4, 2)</span> and <span class="math">(2, 5)</span> shown below.',
          svgPrompt: { kind: 'linear', m: 0.5, b: 4, range: 6, points: [{x:-4,y:2},{x:2,y:5}] },
          options: [
            { id: 'A', html: '<span class="math">y - 5 = ' + frac('1', '2') + '(x - 2)</span>' },
            { id: 'B', html: '<span class="math">y - 2 = ' + frac('1', '2') + '(x + 4)</span>' },
            { id: 'C', html: '<span class="math">y + 5 = ' + frac('1', '2') + '(x + 2)</span>' },
            { id: 'D', html: '<span class="math">y - 5 = 2(x - 2)</span>' },
            { id: 'E', html: '<span class="math">y - 2 = ' + frac('1', '2') + '(x - 4)</span>' }
          ],
          ans: ['A', 'B'],
          optionFeedback: {
            A: 'Correct! Slope = (5 - 2)/(2 - (-4)) = 3/6 = 1/2, using point (2, 5).',
            B: 'Correct! Same slope 1/2, using point (-4, 2) → x - (-4) = x + 4.',
            C: 'Point-slope subtracts (2, 5), giving y - 5 and x - 2, not +5 and +2.',
            D: 'You inverted the slope (rise/run = 3/6 = 1/2, not 6/3 = 2).',
            E: 'For (-4, 2), x - (-4) becomes (x + 4), not (x - 4).'
          },
          explain: 'Slope is 1/2; both (2, 5) and (-4, 2) give valid point-slope equations A and B.'
        },
        {
          id: 'm2q2_4', multi: false, kind: 'mc',
          prompt: '<strong>ELEVATOR:</strong> A cargo lift descends at a constant rate. After 2 seconds its height is 96 ft; after 5 seconds its height is 48 ft. Which equation models height <span class="math">h</span> at time <span class="math">t</span> seconds?',
          options: [
            { id: 'A', html: '<span class="math">h = -16t + 128</span>' },
            { id: 'B', html: '<span class="math">h = -48t + 192</span>' },
            { id: 'C', html: '<span class="math">h = 16t + 64</span>' },
            { id: 'D', html: '<span class="math">h = -16t + 96</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! m = (48 - 96)/(5 - 2) = -48/3 = -16; 96 = -16(2) + b → b = 128.',
            B: 'You forgot to divide Δh = -48 by Δt = 3 seconds!',
            C: 'Since the lift is descending (96 down to 48), slope must be negative (-16), not +16.',
            D: '96 is the height at t = 2 seconds, not the initial height at t = 0 (which is 128).'
          },
          explain: 'm = -16 ft/s and h(0) = 96 + 32 = 128 → h = -16t + 128.'
        },
        {
          id: 'm2q2_5', multi: true, kind: 'mc',
          prompt: 'Given points <span class="math">(3, 1)</span> and <span class="math">(-1, 13)</span>, choose <strong>EXACTLY 2</strong> equations that represent this line.',
          options: [
            { id: 'A', html: '<span class="math">y = -3x + 10</span>' },
            { id: 'B', html: '<span class="math">y - 1 = -3(x - 3)</span>' },
            { id: 'C', html: '<span class="math">y = 3x - 8</span>' },
            { id: 'D', html: '<span class="math">3x - y = 10</span>' },
            { id: 'E', html: '<span class="math">y - 1 = -' + frac('1', '3') + '(x - 3)</span>' }
          ],
          ans: ['A', 'B'],
          optionFeedback: {
            A: 'Correct! Slope = (13 - 1)/(-1 - 3) = 12/-4 = -3, and 1 = -3(3) + 10 → y = -3x + 10.',
            B: 'Correct! Point-slope with m = -3 and (3, 1) is y - 1 = -3(x - 3).',
            C: 'Slope is -3, not +3 (plugging (-1, 13) gives -11 ≠ 13).',
            D: 'Moving -3x from y = -3x + 10 gives 3x + y = 10, not 3x - y = 10.',
            E: 'You inverted Δx/Δy instead of Δy/Δx = 12/-4 = -3.'
          },
          explain: 'm = -3 and b = 10 gives y = -3x + 10 and y - 1 = -3(x - 3).'
        },
        {
          id: 'm2q2_6', multi: false, kind: 'mc',
          prompt: 'Find the slope of a line perpendicular to <span class="math">3x + 4y = 12</span>.',
          options: [
            { id: 'A', html: frac('4', '3') },
            { id: 'B', html: frac('-3', '4') },
            { id: 'C', html: frac('-4', '3') },
            { id: 'D', html: frac('3', '4') }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! The given line has slope -3/4, so the opposite reciprocal is +4/3.',
            B: '-3/4 is the parallel slope, not perpendicular.',
            C: 'Opposite reciprocal flips BOTH the fraction AND the sign (-3/4 → +4/3).',
            D: 'You negated -3/4 without taking the reciprocal.'
          },
          explain: 'y = (-3/4)x + 3 has slope -3/4; perpendicular slope is +4/3.'
        },
        {
          id: 'm2q2_7', multi: false, kind: 'mc',
          prompt: 'What are the x- and y-intercepts of <span class="math">4x - 6y = 24</span>?',
          options: [
            { id: 'A', html: 'x-int (6, 0); y-int (0, -4)' },
            { id: 'B', html: 'x-int (-4, 0); y-int (0, 6)' },
            { id: 'C', html: 'x-int (6, 0); y-int (0, 4)' },
            { id: 'D', html: 'x-int (4, 0); y-int (0, -6)' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Set y = 0 → 4x = 24 → x = 6; set x = 0 → -6y = 24 → y = -4.',
            B: 'You swapped the x-intercept and y-intercept.',
            C: 'Sign error on y-intercept: 24 / -6 = -4, not +4.',
            D: 'You used the coefficients 4 and -6 instead of dividing 24 by them.'
          },
          explain: 'x = 24/4 = 6 and y = 24/-6 = -4.'
        },
        {
          id: 'm2q2_8', multi: false, kind: 'mc',
          prompt: 'Rewrite <span class="math">y = -' + frac('2', '7') + 'x + 3</span> in integer Standard Form <span class="math">Ax + By = C</span> with <span class="math">A &gt; 0</span>.',
          options: [
            { id: 'A', html: '<span class="math">2x + 7y = 21</span>' },
            { id: 'B', html: '<span class="math">2x + 7y = 3</span>' },
            { id: 'C', html: '<span class="math">2x - 7y = 21</span>' },
            { id: 'D', html: '<span class="math">-2x + 7y = 21</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Multiply by 7 → 7y = -2x + 21 → add 2x → 2x + 7y = 21.',
            B: 'Multiply ALL terms by 7, including 3 (7·3 = 21).',
            C: 'Sign error on 7y.',
            D: 'Adding 2x to both sides changes -2x to +2x.'
          },
          explain: '7y = -2x + 21 → 2x + 7y = 21.'
        },
        {
          id: 'm2q2_9', multi: false, kind: 'mc',
          prompt: 'A line passes through <span class="math">(4, -2)</span> with slope <span class="math">0</span>. What is its equation?',
          options: [
            { id: 'A', html: '<span class="math">y = -2</span>' },
            { id: 'B', html: '<span class="math">x = 4</span>' },
            { id: 'C', html: '<span class="math">y = 4</span>' },
            { id: 'D', html: '<span class="math">x = -2</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Slope 0 is a horizontal line y = k passing through y = -2.',
            B: 'x = 4 is a vertical line (undefined slope), not slope 0.',
            C: 'Use the y-coordinate (-2), not the x-coordinate (4).',
            D: 'Horizontal lines have equations y = constant, not x = constant.'
          },
          explain: 'Slope 0 means horizontal: y = -2.'
        },
        {
          id: 'm2q2_10', multi: false, kind: 'mc',
          prompt: 'Which point-slope equation passes through <span class="math">(-3, -7)</span> with slope <span class="math">5</span>?',
          options: [
            { id: 'A', html: '<span class="math">y + 7 = 5(x + 3)</span>' },
            { id: 'B', html: '<span class="math">y - 7 = 5(x - 3)</span>' },
            { id: 'C', html: '<span class="math">y + 3 = 5(x + 7)</span>' },
            { id: 'D', html: '<span class="math">y - 7 = 5(x + 3)</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! y - (-7) = y + 7 and x - (-3) = x + 3.',
            B: 'Minus a negative turns into plus: -(-7) = +7 and -(-3) = +3.',
            C: 'You swapped x₁ = -3 and y₁ = -7.',
            D: 'Remember to flip the sign on y₁ = -7 too!'
          },
          explain: 'y - (-7) = 5(x - (-3)) simplifies to y + 7 = 5(x + 3).'
        }
      ]
    },
    {
      id: 'sec3',
      title: '03 · Systems of Equations & Inequalities',
      subtitle: 'Classify systems, solve 2×2 and 3×3 systems, and graph systems of inequalities.',
      concepts: [
        { id: 'c3_2x2', label: '1. 2×2 Systems & Classification', manipId: 'm2_sys2', qIds: ['m2p3_1', 'm2p3_2', 'm2p3_3'] },
        { id: 'c3_3x3', label: '2. 3×3 Linear Systems', manipId: 'm2_sys3', qIds: ['m2p3_4', 'm2p3_5'] },
        { id: 'c3_sysineq', label: '3. Systems of Inequalities', manipId: 'm2_sysineq', qIds: ['m2p3_6', 'm2p3_7'] }
      ],
      practice: [
        {
          id: 'm2p3_1', tag: 'System Classification',
          prompt: 'Match each system type to the number of solutions.',
          type: 'multi_input',
          fields: [
            { key: 'ci', label: 'Consistent & Independent', kind: 'select', options: ['', 'Exactly one solution', 'Infinitely many solutions', 'No solutions'], ans: 'Exactly one solution' },
            { key: 'cd', label: 'Consistent & Dependent', kind: 'select', options: ['', 'Exactly one solution', 'Infinitely many solutions', 'No solutions'], ans: 'Infinitely many solutions' },
            { key: 'inc', label: 'Inconsistent', kind: 'select', options: ['', 'Exactly one solution', 'Infinitely many solutions', 'No solutions'], ans: 'No solutions' }
          ],
          hint: 'Independent = crosses once; Dependent = same line; Inconsistent = parallel.',
          explain: 'C&I → 1 solution, C&D → ∞ solutions, Inconsistent → 0 solutions.'
        },
        {
          id: 'm2p3_2', tag: 'Substitution Method',
          prompt: 'Solve <span class="math">2x + 3y = 14</span> and <span class="math">x = 5 - y</span>.',
          type: 'multi_input',
          fields: [
            { key: 'x', label: 'x =', placeholder: '1', ans: 1 },
            { key: 'y', label: 'y =', placeholder: '4', ans: 4 }
          ],
          hint: '2(5 - y) + 3y = 14 → 10 + y = 14 → y = 4, then x = 5 - 4 = 1.',
          explain: 'y = 4 and x = 1.'
        },
        {
          id: 'm2p3_3', tag: 'Break-Even Business Model',
          prompt: 'Income is <span class="math">y = 22x - 90</span> and cost is <span class="math">y = 14x + 150</span>. How many items <span class="math">x</span> to break even?',
          type: 'multi_input',
          fields: [{ key: 'x', label: 'Items x =', placeholder: '30', ans: 30 }],
          hint: 'Set 22x - 90 = 14x + 150 → 8x = 240.',
          explain: '8x = 240 → x = 30 items.'
        },
        {
          id: 'm2p3_4', tag: '3×3 System Step 1',
          prompt: 'For <span class="math">x + y + z = 7</span> and <span class="math">x + y - z = 3</span>, subtract the second equation from the first to solve for <span class="math">z</span> first.',
          type: 'multi_input',
          fields: [{ key: 'z', label: 'z =', placeholder: '2', ans: 2 }],
          hint: '(x + y + z) - (x + y - z) = 7 - 3 → 2z = 4 → z = 2.',
          explain: '2z = 4 → z = 2.'
        },
        {
          id: 'm2p3_5', tag: 'Finish 3×3 System',
          prompt: 'If <span class="math">x + y + 2 = 7</span> and <span class="math">x - y + 2 = 1</span>, find <span class="math">x</span> and <span class="math">y</span>.',
          type: 'multi_input',
          fields: [
            { key: 'x', label: 'x =', placeholder: '2', ans: 2 },
            { key: 'y', label: 'y =', placeholder: '3', ans: 3 }
          ],
          hint: 'x + y = 5 and x - y = -1 → add them: 2x = 4 → x = 2, y = 3.',
          explain: 'x = 2, y = 3, z = 2.'
        },
        {
          id: 'm2p3_6', tag: 'Parallel Boundaries System',
          prompt: 'Consider the system <span class="math">x + y &lt; 3</span> AND <span class="math">x + y &gt; -1</span>. Pick where the overlap is.',
          type: 'multi_input',
          fields: [
            { key: 'region', label: 'Shaded region', kind: 'select', options: ['', 'Strip BETWEEN the two parallel lines', 'Above both lines', 'Below both lines', 'No solution'], ans: 'Strip BETWEEN the two parallel lines' }
          ],
          hint: 'Test (0, 0): 0 < 3 (TRUE) and 0 > -1 (TRUE), so the strip containing (0, 0) between the lines is shaded!',
          explain: 'Shading below x + y = 3 and above x + y = -1 overlaps as the strip between them.'
        },
        {
          id: 'm2p3_7', tag: 'Test Point in System of Inequalities',
          prompt: 'Is <span class="math">(1, 3)</span> a solution to BOTH <span class="math">x - 2y &lt; -3</span> and <span class="math">x + y &gt; 2</span>?',
          type: 'multi_input',
          fields: [
            { key: 'ok', label: 'Solution?', kind: 'select', options: ['', 'YES', 'NO'], ans: 'YES' }
          ],
          hint: '1 - 6 = -5 < -3 (TRUE) and 1 + 3 = 4 > 2 (TRUE).',
          explain: 'Both inequalities are true at (1, 3).'
        }
      ],
      quiz: [
        {
          id: 'm2q3_1', multi: false, kind: 'mc',
          prompt: 'Which classification matches a system with <strong>infinitely many solutions</strong>?',
          options: [
            { id: 'A', html: 'Consistent and Dependent' },
            { id: 'B', html: 'Consistent and Independent' },
            { id: 'C', html: 'Inconsistent' },
            { id: 'D', html: 'Inconsistent and Dependent' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Consistent means at least one solution; Dependent means the same line overlaps infinitely.',
            B: 'Consistent & Independent means two distinct lines crossing at exactly 1 solution.',
            C: 'Inconsistent means parallel lines with 0 solutions.',
            D: 'Inconsistent systems have no solutions, never infinitely many.'
          },
          explain: 'Infinitely many solutions = Consistent and Dependent.'
        },
        {
          id: 'm2q3_2', multi: false, kind: 'mc',
          prompt: 'Solve the system: <span class="math">2x + 5y = 14</span> and <span class="math">x = 4 - y</span>.',
          options: [
            { id: 'A', html: '<span class="math">x = 2, y = 2</span>' },
            { id: 'B', html: '<span class="math">x = 6, y = -2</span>' },
            { id: 'C', html: '<span class="math">x = -2, y = 6</span>' },
            { id: 'D', html: '<span class="math">x = 3, y = 1</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! 2(4 - y) + 5y = 14 → 8 + 3y = 14 → y = 2 and x = 4 - 2 = 2.',
            B: 'Check 2(6) + 5(-2) = 12 - 10 = 2 ≠ 14.',
            C: 'You subtracted 4 - (-2) = 6 instead of 4 - 2 = 2, or solved 3y = 18 wrong.',
            D: 'Check 2(3) + 5(1) = 11 ≠ 14.'
          },
          explain: 'Substituting x = 4 - y gives 8 + 3y = 14 → y = 2, x = 2.'
        },
        {
          id: 'm2q3_3', multi: false, kind: 'mc',
          prompt: 'Solve the system as an ordered pair in fraction form: <br><span class="math">3x + 2y = 5</span><br><span class="math">6x - 4y = 2</span>',
          options: [
            { id: 'A', html: '<span class="math">(' + frac('1', '2') + ', ' + frac('7', '4') + ')</span>' },
            { id: 'B', html: '<span class="math">(1, 1)</span>' },
            { id: 'C', html: '<span class="math">(' + frac('7', '4') + ', ' + frac('1', '2') + ')</span>' },
            { id: 'D', html: '<span class="math">(' + frac('2', '3') + ', ' + frac('3', '2') + ')</span>' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'Check 3(1/2) + 2(7/4) = 1.5 + 3.5 = 5, BUT 6(1/2) - 4(7/4) = 3 - 7 = -4 ≠ 2!',
            B: 'Correct! Multiply top by 2: 6x + 4y = 10; add to 6x - 4y = 2 → 12x = 12 → x = 1, y = 1.',
            C: 'Does not satisfy either equation.',
            D: 'Check 3(2/3) + 2(3/2) = 2 + 3 = 5, but 6(2/3) - 4(3/2) = 4 - 6 = -2 ≠ 2.'
          },
          explain: 'Eliminating y gives 12x = 12 → x = 1, then 3(1) + 2y = 5 → y = 1.'
        },
        {
          id: 'm2q3_4', multi: false, kind: 'mc',
          prompt: 'Solve the system as an ordered pair in fraction form: <br><span class="math">5x + 2y = 3</span><br><span class="math">2x - 6y = 5</span>',
          options: [
            { id: 'A', html: '<span class="math">(' + frac('14', '17') + ', -' + frac('19', '34') + ')</span>' },
            { id: 'B', html: '<span class="math">(' + frac('7', '8') + ', -' + frac('11', '16') + ')</span>' },
            { id: 'C', html: '<span class="math">(-' + frac('19', '34') + ', ' + frac('14', '17') + ')</span>' },
            { id: 'D', html: '<span class="math">(' + frac('14', '17') + ', ' + frac('19', '34') + ')</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Multiply top by 3: 15x + 6y = 9; add to 2x - 6y = 5 → 17x = 14 → x = 14/17, then 6y = 2(14/17) - 5 = -57/17 → y = -19/34.',
            B: 'Check your elimination sum: 15x + 2x = 17x, not 16x.',
            C: 'You reversed the ordered pair (y, x) instead of (x, y)!',
            D: 'Sign error solving for y: 2y = 3 - 70/17 = -19/17 → y = -19/34 (negative!).'
          },
          explain: '17x = 14 → x = 14/17; y = -19/34.'
        },
        {
          id: 'm2q3_5', multi: false, kind: 'mc',
          prompt: '<strong>BUSINESS:</strong> Maya sells tote bags. Income is <span class="math">y = 24x - 160</span> and costs are <span class="math">y = 14x + 190</span>. How many totes must she sell to break even?',
          options: [
            { id: 'A', html: '35' },
            { id: 'B', html: '3' },
            { id: 'C', html: '38' },
            { id: 'D', html: '350' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! 24x - 160 = 14x + 190 → 10x = 350 → x = 35.',
            B: 'Sign error subtracting 160 from 190 (190 - 160 = 30) instead of adding 160!',
            C: 'You added 24x + 14x = 38x instead of subtracting 14x.',
            D: '350 is 10x—remember to divide by 10!'
          },
          explain: '10x = 350 → x = 35 tote bags.'
        },
        {
          id: 'm2q3_6', multi: false, kind: 'mc', graphOptions: true,
          prompt: 'Which graph represents the system of inequalities: <br><span class="math">3x - 2y &le; 6</span><br><span class="math">x &gt; -1</span>',
          options: [
            {
              id: 'A',
              svg: {
                kind: 'sysIneq', range: 5,
                l1: { a: 3, b: -2, c: 6, op: '<=', dashed: false },
                l2: { a: 1, b: 0, c: -1, op: '>', dashed: true }
              }
            },
            {
              id: 'B',
              svg: {
                kind: 'sysIneq', range: 5,
                l1: { a: 3, b: -2, c: 6, op: '>=', dashed: false },
                l2: { a: 1, b: 0, c: -1, op: '>', dashed: true }
              }
            },
            {
              id: 'C',
              svg: {
                kind: 'sysIneq', range: 5,
                l1: { a: 3, b: -2, c: 6, op: '<=', dashed: true },
                l2: { a: 1, b: 0, c: -1, op: '>', dashed: true }
              }
            },
            {
              id: 'D',
              svg: {
                kind: 'sysIneq', range: 5,
                l1: { a: 3, b: -2, c: 6, op: '<=', dashed: false },
                l2: { a: 1, b: 0, c: -1, op: '<', dashed: true }
              }
            }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! 3x - 2y ≤ 6 gives solid line y ≥ (3/2)x - 3 (includes (0,0)), and x > -1 is dashed shading to the right.',
            B: 'You forgot to flip ≤ when dividing by -2 in 3x - 2y ≤ 6 (0 ≤ 6 is TRUE, so (0,0) must be shaded!).',
            C: '3x - 2y ≤ 6 has ≤, so that boundary line must be SOLID, not dashed.',
            D: 'x > -1 shades to the RIGHT of x = -1, not to the left.'
          },
          explain: 'y ≥ 1.5x - 3 (solid, above) and x > -1 (dashed, right) overlap in Graph A.'
        },
        {
          id: 'm2q3_7', multi: false, kind: 'mc',
          prompt: 'Which system of inequalities matches two parallel dashed lines <span class="math">x + y = 3</span> and <span class="math">x + y = -1</span> shaded <strong>strictly between</strong> them?',
          options: [
            { id: 'A', html: '<span class="math">x + y &lt; 3</span> and <span class="math">x + y &gt; -1</span>' },
            { id: 'B', html: '<span class="math">x + y &gt; 3</span> and <span class="math">x + y &gt; -1</span>' },
            { id: 'C', html: '<span class="math">x + y &lt; 3</span> and <span class="math">x + y &lt; -1</span>' },
            { id: 'D', html: '<span class="math">x + y &gt; 3</span> and <span class="math">x + y &lt; -1</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Below 3 (< 3) and above -1 (> -1) captures the strip between -1 and 3.',
            B: 'Greater than 3 AND greater than -1 overlaps only ABOVE 3.',
            C: 'Less than 3 AND less than -1 overlaps only BELOW -1.',
            D: 'No number can be simultaneously > 3 and < -1 (no solution).'
          },
          explain: '-1 < x + y < 3 shades between the parallel dashed lines.'
        },
        {
          id: 'm2q3_8', multi: false, kind: 'mc',
          prompt: 'What is the solution to this 3×3 system?<br><span class="math">x + y + z = 6<br>x - y + z = 2<br>x + y - z = 0</span>',
          options: [
            { id: 'A', html: '(1, 2, 3)' },
            { id: 'B', html: '(3, 2, 1)' },
            { id: 'C', html: '(2, 2, 2)' },
            { id: 'D', html: '(1, 3, 2)' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Subtracting eq 3 from eq 1 gives 2z = 6 → z = 3; subtracting eq 2 from eq 1 gives 2y = 4 → y = 2; then x = 6 - 2 - 3 = 1.',
            B: 'You reversed (x, y, z) as (z, y, x): check 3 + 2 - 1 = 4 ≠ 0.',
            C: 'Check eq 2: 2 - 2 + 2 = 2, and eq 3: 2 + 2 - 2 = 2 ≠ 0.',
            D: 'You swapped y and z: check eq 2: 1 - 3 + 2 = 0 ≠ 2.'
          },
          explain: '2z = 6 → z = 3; 2y = 4 → y = 2; x = 1 → (1, 2, 3).'
        },
        {
          id: 'm2q3_9', multi: false, kind: 'mc',
          prompt: 'Complete the inequalities for the shaded overlap containing <span class="math">(0, 3)</span> bounded by dashed lines <span class="math">x - 2y = -4</span> and <span class="math">x + y = 2</span>:',
          svgPrompt: {
            kind: 'sysIneq', range: 5,
            l1: { a: 1, b: -2, c: -4, op: '<', dashed: true },
            l2: { a: 1, b: 1, c: 2, op: '>', dashed: true }
          },
          options: [
            { id: 'A', html: '<span class="math">x - 2y &lt; -4</span> and <span class="math">x + y &gt; 2</span>' },
            { id: 'B', html: '<span class="math">x - 2y &gt; -4</span> and <span class="math">x + y &gt; 2</span>' },
            { id: 'C', html: '<span class="math">x - 2y &lt; -4</span> and <span class="math">x + y &lt; 2</span>' },
            { id: 'D', html: '<span class="math">x - 2y &gt; -4</span> and <span class="math">x + y &lt; 2</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Test (0, 3) inside the shaded region: 0 - 6 = -6 < -4 (TRUE) and 0 + 3 = 3 > 2 (TRUE).',
            B: 'At (0, 3): 0 - 6 = -6 is NOT > -4.',
            C: 'At (0, 3): 0 + 3 = 3 is NOT < 2.',
            D: 'Both inequality signs are reversed from the shaded region.'
          },
          explain: 'Testing (0, 3) in the shaded region verifies x - 2y < -4 and x + y > 2.'
        },
        {
          id: 'm2q3_10', multi: false, kind: 'mc',
          prompt: 'Classify the system <span class="math">2x - 4y = 8</span> and <span class="math">x - 2y = 5</span>.',
          options: [
            { id: 'A', html: 'Inconsistent (no solutions)' },
            { id: 'B', html: 'Consistent and Independent (one solution)' },
            { id: 'C', html: 'Consistent and Dependent (infinitely many solutions)' },
            { id: 'D', html: 'Two solutions' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Dividing the first equation by 2 gives x - 2y = 4 while the second is x - 2y = 5—parallel lines with no intersection.',
            B: 'Both lines have slope +1/2, so they never cross at one point.',
            C: 'Their y-intercepts differ (-2 vs -2.5), so they are parallel, not the same line.',
            D: 'Two straight lines can never intersect at exactly two points.'
          },
          explain: 'x - 2y = 4 and x - 2y = 5 are parallel (4 ≠ 5), so the system is Inconsistent.'
        }
      ]
    }
  ],

  // Diagnostic Test: 15 questions (5 per section)
  diagnostic: [
    {
      num: 1, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'Solve <span class="math">4(2x - 3) - 2(x + 5) = 2</span>.',
      options: [
        { id: 'A', html: '<span class="math">x = 4</span>' },
        { id: 'B', html: '<span class="math">x = ' + frac('2', '3') + '</span>' },
        { id: 'C', html: '<span class="math">x = -' + frac('10', '3') + '</span>' },
        { id: 'D', html: '<span class="math">x = 3</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! 8x - 12 - 2x - 10 = 2 → 6x - 22 = 2 → 6x = 24 → x = 4.',
        B: 'Sign error distributing -2 to +5: -2(+5) = -10, not +10.',
        C: 'You subtracted 22 from 2 instead of adding 22.',
        D: 'Check 4(6-3) - 2(3+5) = 12 - 16 = -4 ≠ 2.'
      },
      explain: '6x - 22 = 2 → 6x = 24 → x = 4.'
    },
    {
      num: 2, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'Solve <span class="math">-5(x - 2) &lt; 15</span>.',
      options: [
        { id: 'A', html: '<span class="math">x &gt; -1</span>' },
        { id: 'B', html: '<span class="math">x &lt; -1</span>' },
        { id: 'C', html: '<span class="math">x &gt; -5</span>' },
        { id: 'D', html: '<span class="math">x &lt; 5</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Dividing by -5 flips < to >: x - 2 > -3 → x > -1.',
        B: 'Forgot to flip < to > when dividing by -5!',
        C: 'Add 2 to -3 (-3 + 2 = -1), do not subtract 2 (-5).',
        D: 'Sign error dividing 15 by -5 (15/-5 = -3, not +3).'
      },
      explain: 'Divide by -5 and flip: x - 2 > -3 → x > -1.'
    },
    {
      num: 3, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'The volume of a square pyramid is <span class="math">V = ' + frac('1', '3') + 'b<sup>2</sup>h</span>. Solve for <span class="math">h</span> when <span class="math">b = 3</span>.',
      options: [
        { id: 'A', html: '<span class="math">h = ' + frac('V', '3') + '</span>' },
        { id: 'B', html: '<span class="math">h = 3V</span>' },
        { id: 'C', html: '<span class="math">h = ' + frac('V', '9') + '</span>' },
        { id: 'D', html: '<span class="math">h = V - 3</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! (1/3)(3²)h = (1/3)(9)h = 3h → V = 3h → h = V/3.',
        B: 'You multiplied by 3 instead of dividing by 3.',
        C: 'You forgot to multiply 3² = 9 by 1/3.',
        D: 'Undo multiplication by dividing, not subtracting.'
      },
      explain: 'V = (1/3)(9)h = 3h → h = V/3.'
    },
    {
      num: 4, section: 'sec1', multi: true, kind: 'mc',
      prompt: 'Choose <strong>EXACTLY 2</strong> equations used to solve <span class="math">4|x + 1| - 4 = 8x + 12</span>.',
      options: [
        { id: 'A', html: '<span class="math">x + 1 = 2x + 4</span>' },
        { id: 'B', html: '<span class="math">x + 1 = -2x - 4</span>' },
        { id: 'C', html: '<span class="math">x + 1 = -2x + 4</span>' },
        { id: 'D', html: '<span class="math">x + 1 = 2x + 2</span>' },
        { id: 'E', html: '<span class="math">x - 1 = 2x + 4</span>' }
      ],
      ans: ['A', 'B'],
      optionFeedback: {
        A: 'Correct! 4|x + 1| = 8x + 16 → |x + 1| = 2x + 4 → Case 1: x + 1 = 2x + 4.',
        B: 'Correct! Case 2 negates both terms: x + 1 = -(2x + 4) = -2x - 4.',
        C: 'Distribute the negative to +4 as well: -(2x + 4) = -2x - 4, not +4.',
        D: 'Isolate |x + 1| first: adding 4 to 12 gives 16, then 16/4 = 4, not 2.',
        E: 'Keep x + 1 inside the absolute value bars unchanged.'
      },
      explain: '|x + 1| = 2x + 4 splits into x + 1 = 2x + 4 and x + 1 = -2x - 4.'
    },
    {
      num: 5, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'Solve <span class="math">|2x - 6| &le; 4</span>.',
      options: [
        { id: 'A', html: '<span class="math">1 &le; x &le; 5</span>' },
        { id: 'B', html: '<span class="math">x &le; 1 or x &ge; 5</span>' },
        { id: 'C', html: '<span class="math">-5 &le; x &le; -1</span>' },
        { id: 'D', html: '<span class="math">1 &lt; x &lt; 5</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! -4 ≤ 2x - 6 ≤ 4 → 2 ≤ 2x ≤ 10 → 1 ≤ x ≤ 5.',
        B: '≤ gives an AND (between) interval, not outward OR rays.',
        C: 'Add +6 across the inequality, don’t subtract 6.',
        D: '≤ includes the endpoints 1 and 5.'
      },
      explain: '-4 ≤ 2x - 6 ≤ 4 → 1 ≤ x ≤ 5.'
    },
    {
      num: 6, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'Convert <span class="math">y + ' + frac('2', '3') + 'x = 5</span> to integer Standard Form <span class="math">Ax + By = C</span>.',
      options: [
        { id: 'A', html: '<span class="math">2x + 3y = 15</span>' },
        { id: 'B', html: '<span class="math">2x + 3y = 5</span>' },
        { id: 'C', html: '<span class="math">2x - 3y = 15</span>' },
        { id: 'D', html: '<span class="math">3x + 2y = 15</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Multiply every term by 3: 3y + 2x = 15 → 2x + 3y = 15.',
        B: 'Remember to multiply 5 by 3 as well (5·3 = 15).',
        C: '+3y stays +3y.',
        D: 'Don’t swap the coefficients of x and y.'
      },
      explain: 'Multiply by 3 → 2x + 3y = 15.'
    },
    {
      num: 7, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'Rewrite <span class="math">6x - 3y = 15</span> in slope-intercept form.',
      options: [
        { id: 'A', html: '<span class="math">y = 2x - 5</span>' },
        { id: 'B', html: '<span class="math">y = -2x - 5</span>' },
        { id: 'C', html: '<span class="math">y = 2x + 5</span>' },
        { id: 'D', html: '<span class="math">y = -2x + 5</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! -3y = -6x + 15 → divide by -3 → y = 2x - 5.',
        B: 'Negatives cancel when dividing -6x by -3 (+2x).',
        C: '+15 divided by -3 is -5, not +5.',
        D: 'Both signs were flipped incorrectly.'
      },
      explain: '-3y = -6x + 15 → y = 2x - 5.'
    },
    {
      num: 8, section: 'sec2', multi: true, kind: 'mc',
      prompt: 'Choose <strong>EXACTLY 2</strong> equations representing the line through <span class="math">(1, 4)</span> and <span class="math">(3, 10)</span>.',
      options: [
        { id: 'A', html: '<span class="math">y = 3x + 1</span>' },
        { id: 'B', html: '<span class="math">y - 4 = 3(x - 1)</span>' },
        { id: 'C', html: '<span class="math">y - 10 = ' + frac('1', '3') + '(x - 3)</span>' },
        { id: 'D', html: '<span class="math">y + 4 = 3(x + 1)</span>' },
        { id: 'E', html: '<span class="math">3x + y = 1</span>' }
      ],
      ans: ['A', 'B'],
      optionFeedback: {
        A: 'Correct! Slope = (10 - 4)/(3 - 1) = 3; 4 = 3(1) + 1 → y = 3x + 1.',
        B: 'Correct! Point-slope with m = 3 and (1, 4) is y - 4 = 3(x - 1).',
        C: 'Slope is (10 - 4)/(3 - 1) = 3, not 1/3.',
        D: 'Point-slope subtracts positive coordinates: y - 4 and x - 1, not +.',
        E: 'Standard form for y = 3x + 1 is 3x - y = -1, not 3x + y = 1.'
      },
      explain: 'm = 3, b = 1 → y = 3x + 1 and y - 4 = 3(x - 1).'
    },
    {
      num: 9, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'A car travels at constant speed: after 2 hr it is 130 mi from home; after 5 hr it is 310 mi from home. Which equation models distance <span class="math">d</span> after <span class="math">t</span> hours?',
      options: [
        { id: 'A', html: '<span class="math">d = 60t + 10</span>' },
        { id: 'B', html: '<span class="math">d = 60t + 130</span>' },
        { id: 'C', html: '<span class="math">d = 180t - 230</span>' },
        { id: 'D', html: '<span class="math">d = 60t - 10</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! m = (310 - 130)/(5 - 2) = 180/3 = 60; 130 = 60(2) + b → b = 10.',
        B: '130 is the distance at t = 2, not t = 0.',
        C: 'Divide Δd = 180 by Δt = 3 hours to get speed 60 mph.',
        D: '130 - 120 = +10, not -10.'
      },
      explain: 'm = 60 and d(0) = 130 - 120 = 10 → d = 60t + 10.'
    },
    {
      num: 10, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'Which point-slope form uses <span class="math">(-5, 2)</span> with slope <span class="math">-' + frac('3', '4') + '</span>?',
      options: [
        { id: 'A', html: '<span class="math">y - 2 = -' + frac('3', '4') + '(x + 5)</span>' },
        { id: 'B', html: '<span class="math">y + 2 = -' + frac('3', '4') + '(x - 5)</span>' },
        { id: 'C', html: '<span class="math">y - 2 = -' + frac('3', '4') + '(x - 5)</span>' },
        { id: 'D', html: '<span class="math">y + 5 = -' + frac('3', '4') + '(x - 2)</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! y - 2 = (-3/4)(x - (-5)) = (-3/4)(x + 5).',
        B: 'You flipped the signs of both coordinates backwards.',
        C: 'x - (-5) becomes x + 5, not x - 5.',
        D: 'You swapped x₁ = -5 and y₁ = 2.'
      },
      explain: 'y - 2 = (-3/4)(x + 5).'
    },
    {
      num: 11, section: 'sec3', multi: false, kind: 'mc',
      prompt: 'Which system type has <strong>no solutions</strong>?',
      options: [
        { id: 'A', html: 'Inconsistent' },
        { id: 'B', html: 'Consistent and Independent' },
        { id: 'C', html: 'Consistent and Dependent' },
        { id: 'D', html: 'Dependent and Independent' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Parallel lines never intersect, so the system is Inconsistent (0 solutions).',
        B: 'Consistent & Independent has 1 unique solution.',
        C: 'Consistent & Dependent has infinitely many solutions.',
        D: 'A system cannot be both dependent and independent.'
      },
      explain: 'No solutions = Inconsistent.'
    },
    {
      num: 12, section: 'sec3', multi: false, kind: 'mc',
      prompt: 'Solve: <span class="math">3x - 2y = 12</span> and <span class="math">y = x - 4</span>.',
      options: [
        { id: 'A', html: '(4, 0)' },
        { id: 'B', html: '(0, 4)' },
        { id: 'C', html: '(2, -2)' },
        { id: 'D', html: '(8, 4)' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! 3x - 2(x - 4) = 12 → x + 8 = 12 → x = 4, y = 4 - 4 = 0.',
        B: 'Check 3(0) - 2(4) = -8 ≠ 12.',
        C: 'Sign error distributing -2(-4): -2(-4) = +8, not -8!',
        D: 'Check 3(8) - 2(4) = 16 ≠ 12.'
      },
      explain: '3x - 2x + 8 = 12 → x = 4, y = 0.'
    },
    {
      num: 13, section: 'sec3', multi: false, kind: 'mc',
      prompt: 'Solve the system: <span class="math">3x + 4y = 2</span> and <span class="math">5x - 2y = 12</span>.',
      options: [
        { id: 'A', html: '<span class="math">(2, -1)</span>' },
        { id: 'B', html: '<span class="math">(-1, 2)</span>' },
        { id: 'C', html: '<span class="math">(2, 1)</span>' },
        { id: 'D', html: '<span class="math">(1, -' + frac('1', '4') + ')</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Multiply bottom by 2: 10x - 4y = 24; add to 3x + 4y = 2 → 13x = 26 → x = 2, y = -1.',
        B: 'Reversed (y, x) instead of (x, y).',
        C: 'Sign error on y: 6 + 4y = 2 → 4y = -4 → y = -1, not +1.',
        D: 'Check 5(1) - 2(-1/4) = 5.5 ≠ 12.'
      },
      explain: '13x = 26 → x = 2, y = -1.'
    },
    {
      num: 14, section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
      prompt: 'Which graph represents <span class="math">x + y &le; 2</span> and <span class="math">y &gt; -1</span>?',
      options: [
        {
          id: 'A',
          svg: {
            kind: 'sysIneq', range: 5,
            l1: { a: 1, b: 1, c: 2, op: '<=', dashed: false },
            l2: { a: 0, b: 1, c: -1, op: '>', dashed: true }
          }
        },
        {
          id: 'B',
          svg: {
            kind: 'sysIneq', range: 5,
            l1: { a: 1, b: 1, c: 2, op: '>=', dashed: false },
            l2: { a: 0, b: 1, c: -1, op: '>', dashed: true }
          }
        },
        {
          id: 'C',
          svg: {
            kind: 'sysIneq', range: 5,
            l1: { a: 1, b: 1, c: 2, op: '<=', dashed: true },
            l2: { a: 0, b: 1, c: -1, op: '>', dashed: false }
          }
        },
        {
          id: 'D',
          svg: {
            kind: 'sysIneq', range: 5,
            l1: { a: 1, b: 1, c: 2, op: '<=', dashed: false },
            l2: { a: 0, b: 1, c: -1, op: '<', dashed: true }
          }
        }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! x + y ≤ 2 is solid and shaded below (includes (0,0)), while y > -1 is dashed and shaded above.',
        B: 'Test (0, 0) in x + y ≤ 2: 0 ≤ 2 is TRUE, so shade BELOW x + y = 2, not above.',
        C: 'Boundary line types are swapped: ≤ is SOLID and > is DASHED.',
        D: 'y > -1 shades ABOVE y = -1, not below.'
      },
      explain: 'Solid below x + y = 2 and dashed above y = -1.'
    },
    {
      num: 15, section: 'sec3', multi: false, kind: 'mc',
      prompt: 'Solve the 3×3 system:<br><span class="math">x + y + z = 5<br>x - y + z = 3<br>x + y - z = 1</span>',
      options: [
        { id: 'A', html: '(2, 1, 2)' },
        { id: 'B', html: '(1, 2, 2)' },
        { id: 'C', html: '(2, 2, 1)' },
        { id: 'D', html: '(3, 1, 1)' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Eq1 - Eq3 gives 2z = 4 → z = 2; Eq1 - Eq2 gives 2y = 2 → y = 1; x = 5 - 1 - 2 = 2.',
        B: 'Check Eq2: 1 - 2 + 2 = 1 ≠ 3.',
        C: 'Check Eq3: 2 + 2 - 1 = 3 ≠ 1.',
        D: 'Check Eq2: 3 - 1 + 1 = 3, and Eq3: 3 + 1 - 1 = 3 ≠ 1.'
      },
      explain: 'z = 2, y = 1, x = 2 → (2, 1, 2).'
    }
  ],

  // Practice Test A: 20 questions modeling Mod 2 Exam Blueprint (zero verbatim overlap)
  testA: {
    id: 'testA',
    title: 'Practice Test A',
    subtitle: '20 questions covering all Module 2 skills.',
    items: [
      {
        num: 1, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Solve <span class="math">3(4x - 5) - 2(3x - 4) = 29</span>. Round to the nearest hundredth if needed.',
        options: [
          { id: 'A', html: '<span class="math">x = 6</span>' },
          { id: 'B', html: '<span class="math">x = ' + frac('10', '3') + '</span>' },
          { id: 'C', html: '<span class="math">x = ' + frac('22', '3') + '</span>' },
          { id: 'D', html: '<span class="math">x = 2</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! 12x - 15 - 6x + 8 = 29 → 6x - 7 = 29 → 6x = 36 → x = 6.',
          B: 'Sign error distributing -2(-4): (-2)(-4) = +8, not -8! Using -8 gives 6x - 23 = 29 or adding wrong.',
          C: 'Sign error moving -7 across the equals sign (29 + 7 = 36, not 22).',
          D: 'Check 3(8-5) - 2(6-4) = 9 - 4 = 5 ≠ 29.'
        },
        explain: '12x - 15 - 6x + 8 = 29 → 6x - 7 = 29 → 6x = 36 → x = 6.'
      },
      {
        num: 2, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Solve <span class="math">-4(x + 3) &ge; -20</span>.',
        options: [
          { id: 'A', html: '<span class="math">x &le; 2</span>' },
          { id: 'B', html: '<span class="math">x &ge; 2</span>' },
          { id: 'C', html: '<span class="math">x &le; 8</span>' },
          { id: 'D', html: '<span class="math">x &ge; -8</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Divide by -4 and flip ≥ to ≤: x + 3 ≤ 5 → x ≤ 2.',
          B: 'Forgot to flip ≥ to ≤ when dividing by -4.',
          C: 'Subtract 3 from 5 (5 - 3 = 2), do not add 3.',
          D: 'Two errors: forgot to flip the sign AND added 3 with wrong sign.'
        },
        explain: 'x + 3 ≤ 5 → x ≤ 2.'
      },
      {
        num: 3, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'The surface area of a right square pyramid is <span class="math">A = b<sup>2</sup> + 2bh</span>. Solve the formula for <span class="math">h</span> if <span class="math">b = 5</span>.',
        options: [
          { id: 'A', html: '<span class="math">h = ' + frac('A - 25', '10') + '</span>' },
          { id: 'B', html: '<span class="math">h = ' + frac('A + 25', '10') + '</span>' },
          { id: 'C', html: '<span class="math">h = ' + frac('A - 10', '10') + '</span>' },
          { id: 'D', html: '<span class="math">h = ' + frac('A - 25', '2') + '</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Plug b = 5: A = 25 + 10h → h = (A - 25)/10.',
          B: 'Subtract 25 from A, do not add 25.',
          C: '5² = 25, not 5·2 = 10.',
          D: 'Plug b = 5 into 2bh as well: 2(5)h = 10h, not 2h.'
        },
        explain: 'A = 25 + 10h → h = (A - 25)/10.'
      },
      {
        num: 4, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Place the steps to solve <span class="math">3(x + 4) - 7x &gt; 24</span> in correct order.',
        options: [
          { id: 'A', html: '<span class="math">3x + 12 - 7x &gt; 24 &rarr; 12 - 4x &gt; 24 &rarr; -4x &gt; 12 &rarr; x &lt; -3</span>' },
          { id: 'B', html: '<span class="math">3x + 12 - 7x &gt; 24 &rarr; 12 - 4x &gt; 24 &rarr; -4x &gt; 12 &rarr; x &gt; -3</span>' },
          { id: 'C', html: '<span class="math">3x + 12 - 7x &gt; 24 &rarr; 12 - 4x &gt; 24 &rarr; -4x &gt; 36 &rarr; x &lt; -9</span>' },
          { id: 'D', html: '<span class="math">3x + 4 - 7x &gt; 24 &rarr; 4 - 4x &gt; 24 &rarr; -4x &gt; 20 &rarr; x &lt; -5</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Distribute 3, combine 3x - 7x = -4x, subtract 12 (12), and divide by -4 flipping > to <.',
          B: 'Dividing by -4 must flip > to <.',
          C: 'Subtract 12 from 24 (24 - 12 = 12), do not add 12 (36).',
          D: 'Distribute 3 to 4 as well: 3(4) = 12, not 4.'
        },
        explain: '3x + 12 - 7x > 24 → 12 - 4x > 24 → -4x > 12 → x < -3.'
      },
      {
        num: 5, section: 'sec1', multi: true, kind: 'mc',
        prompt: 'Choose <strong>EXACTLY 2</strong> equations below that could be used to solve <span class="math">2|x - 4| + 6 = 8x - 10</span>.',
        options: [
          { id: 'A', html: '<span class="math">x - 4 = 4x - 8</span>' },
          { id: 'B', html: '<span class="math">x - 4 = -4x + 8</span>' },
          { id: 'C', html: '<span class="math">x - 4 = -4x - 8</span>' },
          { id: 'D', html: '<span class="math">x + 4 = 4x - 8</span>' },
          { id: 'E', html: '<span class="math">x - 4 = 4x - 2</span>' }
        ],
        ans: ['A', 'B'],
        optionFeedback: {
          A: 'Correct! Subtract 6 → 2|x - 4| = 8x - 16 → divide by 2 → |x - 4| = 4x - 8 → x - 4 = 4x - 8.',
          B: 'Correct! Case 2 negates both terms: x - 4 = -(4x - 8) = -4x + 8.',
          C: 'Negating -8 gives +8, not -8.',
          D: 'Do not change x - 4 inside the absolute value bars.',
          E: 'Subtract 6 from -10 (-10 - 6 = -16), then divide -16 by 2 = -8, not -2.'
        },
        explain: '|x - 4| = 4x - 8 gives x - 4 = 4x - 8 and x - 4 = -4x + 8.'
      },
      {
        num: 6, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Solve <span class="math">2|x - 4| + 6 = 8x - 10</span>.',
        options: [
          { id: 'A', html: '<span class="math">x = ' + frac('12', '5') + ' (2.4)</span>' },
          { id: 'B', html: '<span class="math">x = ' + frac('4', '3') + ' (1.33)</span>' },
          { id: 'C', html: '<span class="math">x = 2.4</span> and <span class="math">x = ' + frac('4', '3') + '</span>' },
          { id: 'D', html: 'No solution' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Case 1 gives 3x = 4 → x = 4/3, which is EXTRANEOUS (8(4/3)-10 = 2/3, while 2|4/3-4|+6 = 34/3). Case 2 gives 5x = 12 → x = 2.4 (valid!).',
          B: 'Plug x = 4/3 back in: 2|4/3 - 4| + 6 = 34/3 while 8(4/3) - 10 = 2/3—x = 4/3 is extraneous!',
          C: 'Always check BOTH roots in the original equation—x = 4/3 fails.',
          D: 'x = 2.4 checks out: 2|2.4 - 4| + 6 = 9.2 and 8(2.4) - 10 = 9.2.'
        },
        explain: 'x = 4/3 is extraneous; x = 12/5 = 2.4 is the unique solution.'
      },
      {
        num: 7, section: 'sec1', multi: false, kind: 'mc',
        prompt: '<strong>RUNNING:</strong> Leo typically runs 52 laps per week, but his count may vary by as much as 6 laps. What is the range of laps <span class="math">x</span> he could run?',
        options: [
          { id: 'A', html: '<span class="math">{x | 46 &le; x &le; 58}</span>' },
          { id: 'B', html: '<span class="math">{x | 46 &lt; x &lt; 58}</span>' },
          { id: 'C', html: '<span class="math">{x | 49 &le; x &le; 55}</span>' },
          { id: 'D', html: '<span class="math">{x | x &le; 46 or x &ge; 58}</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! 52 - 6 = 46 and 52 + 6 = 58 inclusive.',
          B: '"As much as 6" includes 6, so use ≤.',
          C: 'Do not cut 6 in half—it varies up to 6 laps both below and above 52.',
          D: 'Values stay between 46 and 58, not outside.'
        },
        explain: '52 ± 6 gives {x | 46 ≤ x ≤ 58}.'
      },
      {
        num: 8, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Which represents <span class="math">y - ' + frac('3', '4') + 'x = 5</span> in Standard Form <span class="math">Ax + By = C</span>?',
        options: [
          { id: 'A', html: '<span class="math">3x - 4y = -20</span>' },
          { id: 'B', html: '<span class="math">-3x + 4y = -20</span>' },
          { id: 'C', html: '<span class="math">-' + frac('3', '4') + 'x + y = 5</span>' },
          { id: 'D', html: '<span class="math">3x - 4y = 5</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Multiply by -4 to clear fractions and make A > 0: 3x - 4y = -20.',
          B: 'With -3x + 4y, the right side would be +20, not -20.',
          C: 'Standard form requires integer coefficients (no fractions).',
          D: 'Multiply 5 by -4 as well (-20, not 5).'
        },
        explain: '3x - 4y = -20.'
      },
      {
        num: 9, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Write <span class="math">4x - 5y = 20</span> in slope-intercept form.',
        options: [
          { id: 'A', html: '<span class="math">y = ' + frac('4', '5') + 'x - 4</span>' },
          { id: 'B', html: '<span class="math">y = -' + frac('4', '5') + 'x - 4</span>' },
          { id: 'C', html: '<span class="math">y = ' + frac('4', '5') + 'x + 4</span>' },
          { id: 'D', html: '<span class="math">y = ' + frac('5', '4') + 'x - 4</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! -5y = -4x + 20 → y = (4/5)x - 4.',
          B: 'Negatives cancel when dividing -4x by -5.',
          C: '+20 / -5 = -4, not +4.',
          D: 'Divide by -5 (coefficient of y), not by 4.'
        },
        explain: '-5y = -4x + 20 → y = (4/5)x - 4.'
      },
      {
        num: 10, section: 'sec2', multi: true, kind: 'mc',
        prompt: 'Select ALL equations that model the line through <span class="math">(-2, -1)</span> and <span class="math">(3, 2)</span> shown below.',
        svgPrompt: { kind: 'linear', m: 0.6, b: 0.2, range: 5, points: [{x:-2,y:-1},{x:3,y:2}] },
        options: [
          { id: 'A', html: '<span class="math">y - 2 = ' + frac('3', '5') + '(x - 3)</span>' },
          { id: 'B', html: '<span class="math">y + 1 = ' + frac('3', '5') + '(x + 2)</span>' },
          { id: 'C', html: '<span class="math">y - 1 = ' + frac('3', '5') + '(x - 2)</span>' },
          { id: 'D', html: '<span class="math">y - 2 = ' + frac('5', '3') + '(x - 3)</span>' },
          { id: 'E', html: '<span class="math">y + 2 = ' + frac('3', '5') + '(x + 3)</span>' }
        ],
        ans: ['A', 'B'],
        optionFeedback: {
          A: 'Correct! m = (2 - (-1))/(3 - (-2)) = 3/5, using (3, 2).',
          B: 'Correct! m = 3/5, using (-2, -1) → y + 1 = (3/5)(x + 2).',
          C: 'For (-2, -1), y - (-1) is y + 1 and x - (-2) is x + 2.',
          D: 'Rise is 3 and run is 5 (m = 3/5, not 5/3).',
          E: 'Signs are flipped backwards for (3, 2).'
        },
        explain: 'Slope is 3/5; both (3, 2) and (-2, -1) produce choices A and B.'
      },
      {
        num: 11, section: 'sec2', multi: false, kind: 'mc',
        prompt: '<strong>ROCKET:</strong> After 1 second, velocity is 104 ft/s. After 4 seconds, velocity is 8 ft/s (constant acceleration). Which equation models velocity <span class="math">v</span> at time <span class="math">t</span>?',
        options: [
          { id: 'A', html: '<span class="math">v = -32t + 136</span>' },
          { id: 'B', html: '<span class="math">v = -96t + 200</span>' },
          { id: 'C', html: '<span class="math">v = 32t + 72</span>' },
          { id: 'D', html: '<span class="math">v = -32t + 104</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! m = (8 - 104)/(4 - 1) = -96/3 = -32; 104 = -32(1) + b → b = 136.',
          B: 'Divide -96 by Δt = 3 seconds to get -32.',
          C: 'Velocity drops from 104 to 8, so slope must be negative.',
          D: '104 is velocity at t = 1, not initial velocity at t = 0 (136).'
        },
        explain: 'v = -32t + 136.'
      },
      {
        num: 12, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Match each classification to its number of solutions: <strong>(1) Consistent &amp; Dependent, (2) Consistent &amp; Independent, (3) Inconsistent</strong>.',
        options: [
          { id: 'A', html: '(1) infinitely many; (2) exactly one; (3) no solutions' },
          { id: 'B', html: '(1) exactly one; (2) infinitely many; (3) no solutions' },
          { id: 'C', html: '(1) infinitely many; (2) no solutions; (3) exactly one' },
          { id: 'D', html: '(1) two solutions; (2) exactly one; (3) no solutions' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Dependent = same line (∞); Independent = crossing once (1); Inconsistent = parallel (0).',
          B: 'Dependent vs Independent are swapped.',
          C: 'Consistent systems ALWAYS have at least 1 solution; Inconsistent has 0.',
          D: 'Two straight lines cannot cross at 2 points.'
        },
        explain: 'C&D → infinitely many; C&I → exactly one; Inconsistent → no solutions.'
      },
      {
        num: 13, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'If <span class="math">5x + 2y = 13</span> and <span class="math">x = 5 - y</span>, find <span class="math">x</span> and <span class="math">y</span>.',
        options: [
          { id: 'A', html: '<span class="math">x = 4, y = 1</span>' },
          { id: 'B', html: '<span class="math">x = 1, y = 4</span>' },
          { id: 'C', html: '<span class="math">x = 9, y = -4</span>' },
          { id: 'D', html: '<span class="math">x = -3, y = 8</span>' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'You swapped x and y! Check 5(4) + 2(1) = 22 ≠ 13.',
          B: 'Correct! 5(5 - y) + 2y = 13 → 25 - 3y = 13 → y = 4, x = 5 - 4 = 1.',
          C: 'Sign error solving -3y = -12 (y = +4, not -4, which gave x = 5 - (-4) = 9).',
          D: 'Check 5(-3) + 2(8) = 1 ≠ 13.'
        },
        explain: '25 - 3y = 13 → y = 4 and x = 5 - 4 = 1.'
      },
      {
        num: 14, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Solve the system in fraction form: <br><span class="math">3x + 4y = 2</span><br><span class="math">x - 8y = 5</span>',
        options: [
          { id: 'A', html: '<span class="math">(' + frac('9', '7') + ', -' + frac('13', '28') + ')</span>' },
          { id: 'B', html: '<span class="math">(' + frac('9', '7') + ', ' + frac('13', '28') + ')</span>' },
          { id: 'C', html: '<span class="math">(-' + frac('13', '28') + ', ' + frac('9', '7') + ')</span>' },
          { id: 'D', html: '<span class="math">(' + frac('4', '7') + ', -' + frac('1', '7') + ')</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Multiply top by 2: 6x + 8y = 4; add to x - 8y = 5 → 7x = 9 → x = 9/7, then 8y = 9/7 - 5 = -26/7 → y = -13/28.',
          B: 'Sign error solving for y: 4y = 2 - 27/7 = -13/7 → y = -13/28 (negative!).',
          C: 'You swapped (y, x) instead of (x, y).',
          D: 'Check 3(4/7) + 4(-1/7) = 8/7 ≠ 2.'
        },
        explain: '7x = 9 → x = 9/7; y = -13/28.'
      },
      {
        num: 15, section: 'sec3', multi: false, kind: 'mc',
        prompt: '<strong>BUSINESS:</strong> Sam makes custom mugs. Income is <span class="math">y = 18x - 140</span> and costs are <span class="math">y = 10x + 180</span>. How many mugs must Sam sell to break even?',
        options: [
          { id: 'A', html: '40' },
          { id: 'B', html: '5' },
          { id: 'C', html: '320' },
          { id: 'D', html: '11' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! 18x - 140 = 10x + 180 → 8x = 320 → x = 40.',
          B: 'You subtracted 180 - 140 = 40 instead of adding 140 to 180!',
          C: '320 is 8x—divide by 8 to find x.',
          D: 'You added 18x + 10x = 28x instead of subtracting 10x.'
        },
        explain: '8x = 320 → x = 40 mugs.'
      },
      {
        num: 16, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Complete the inequalities for the shaded overlap containing <span class="math">(0, 3)</span> bounded by dashed lines <span class="math">x - 3y = -3</span> and <span class="math">x + 2y = 4</span>:',
        svgPrompt: {
          kind: 'sysIneq', range: 5,
          l1: { a: 1, b: -3, c: -3, op: '<', dashed: true },
          l2: { a: 1, b: 2, c: 4, op: '>', dashed: true }
        },
        options: [
          { id: 'A', html: '<span class="math">x - 3y &lt; -3</span> and <span class="math">x + 2y &gt; 4</span>' },
          { id: 'B', html: '<span class="math">x - 3y &gt; -3</span> and <span class="math">x + 2y &gt; 4</span>' },
          { id: 'C', html: '<span class="math">x - 3y &lt; -3</span> and <span class="math">x + 2y &lt; 4</span>' },
          { id: 'D', html: '<span class="math">x - 3y &gt; -3</span> and <span class="math">x + 2y &lt; 4</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! At (0, 3): 0 - 9 = -9 < -3 (TRUE) and 0 + 6 = 6 > 4 (TRUE).',
          B: 'At (0, 3): -9 is NOT > -3.',
          C: 'At (0, 3): 6 is NOT < 4.',
          D: 'Both inequality directions are flipped.'
        },
        explain: 'Test point (0, 3) confirms x - 3y < -3 and x + 2y > 4.'
      },
      {
        num: 17, section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
        prompt: 'Which graph represents <span class="math">3x - 4y &le; 8</span> and <span class="math">x &lt; -1</span>?',
        options: [
          {
            id: 'A',
            svg: {
              kind: 'sysIneq', range: 5,
              l1: { a: 3, b: -4, c: 8, op: '<=', dashed: false },
              l2: { a: 1, b: 0, c: -1, op: '<', dashed: true }
            }
          },
          {
            id: 'B',
            svg: {
              kind: 'sysIneq', range: 5,
              l1: { a: 3, b: -4, c: 8, op: '>=', dashed: false },
              l2: { a: 1, b: 0, c: -1, op: '<', dashed: true }
            }
          },
          {
            id: 'C',
            svg: {
              kind: 'sysIneq', range: 5,
              l1: { a: 3, b: -4, c: 8, op: '<=', dashed: true },
              l2: { a: 1, b: 0, c: -1, op: '<', dashed: true }
            }
          },
          {
            id: 'D',
            svg: {
              kind: 'sysIneq', range: 5,
              l1: { a: 3, b: -4, c: 8, op: '<=', dashed: false },
              l2: { a: 1, b: 0, c: -1, op: '>', dashed: true }
            }
          }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! 3x - 4y ≤ 8 is solid and shades above (includes (0,0)), and x < -1 is dashed shading left.',
          B: 'You forgot to flip ≤ when dividing by -4 (3x - 4y ≤ 8 → y ≥ ¾x - 2, shaded above).',
          C: '3x - 4y ≤ 8 has ≤, so that boundary must be SOLID.',
          D: 'x < -1 shades to the LEFT of x = -1, not to the right.'
        },
        explain: 'Solid above y = ¾x - 2 and dashed left of x = -1.'
      },
      {
        num: 18, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Which graph description matches the system <span class="math">x + y &lt; 3</span> and <span class="math">x + y &gt; -3</span>?',
        options: [
          { id: 'A', html: 'Dashed parallel lines shaded BETWEEN them (contains (0, 0))' },
          { id: 'B', html: 'Dashed parallel lines shaded ABOVE x + y = 3' },
          { id: 'C', html: 'Dashed parallel lines shaded BELOW x + y = -3' },
          { id: 'D', html: 'Solid parallel lines shaded BETWEEN them' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! (0, 0) satisfies 0 < 3 and 0 > -3, so the strip between the dashed lines is shaded.',
          B: 'Above x + y = 3 fails x + y < 3.',
          C: 'Below x + y = -3 fails x + y > -3.',
          D: 'Strict < and > require DASHED lines, not solid.'
        },
        explain: '-3 < x + y < 3 shades the strip between two dashed parallel lines.'
      },
      {
        num: 19, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'What is the solution of this 3×3 system?<br><span class="math">x + y + z = 7<br>x - y + z = -1<br>x + y - z = 3</span>',
        options: [
          { id: 'A', html: '(1, 4, 2)' },
          { id: 'B', html: '(2, 4, 1)' },
          { id: 'C', html: '(1, 2, 4)' },
          { id: 'D', html: '(3, 2, 2)' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Eq1 - Eq3 gives 2z = 4 → z = 2; Eq1 - Eq2 gives 2y = 8 → y = 4; x = 7 - 4 - 2 = 1.',
          B: 'You swapped x and z (check Eq3: 2 + 4 - 1 = 5 ≠ 3).',
          C: 'You swapped y and z (check Eq2: 1 - 2 + 4 = 3 ≠ -1).',
          D: 'Check Eq2: 3 - 2 + 2 = 3 ≠ -1.'
        },
        explain: '2z = 4 → z = 2; 2y = 8 → y = 4; x = 1 → (1, 4, 2).'
      },
      {
        num: 20, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Solve <span class="math">|3x - 6| + 2 &gt; 11</span>.',
        options: [
          { id: 'A', html: '<span class="math">x &lt; -1 or x &gt; 5</span>' },
          { id: 'B', html: '<span class="math">-1 &lt; x &lt; 5</span>' },
          { id: 'C', html: '<span class="math">x &le; -1 or x &ge; 5</span>' },
          { id: 'D', html: '<span class="math">x &lt; -5 or x &gt; 1</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! |3x - 6| > 9 → 3x - 6 < -9 (x < -1) or 3x - 6 > 9 (x > 5).',
          B: 'Greater-than (> "greatOR") gives outward OR rays, not between.',
          C: 'Strict > requires < and >, not ≤ and ≥.',
          D: 'Sign error adding 6 to -9 and +9.'
        },
        explain: '|3x - 6| > 9 gives x < -1 or x > 5.'
      }
    ]
  },

  // Practice Test B: 20 fresh questions distinct from Test A and Mod 2 PDF
  testB: {
    id: 'testB',
    title: 'Practice Test B',
    subtitle: '20 new questions · Second full Module 2 practice test.',
    items: [
      {
        num: 1, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Solve <span class="math">5(2x - 1) - 3(x + 4) = 25</span>.',
        options: [
          { id: 'A', html: '<span class="math">x = 6</span>' },
          { id: 'B', html: '<span class="math">x = ' + frac('18', '7') + '</span>' },
          { id: 'C', html: '<span class="math">x = ' + frac('8', '7') + '</span>' },
          { id: 'D', html: '<span class="math">x = 4</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! 10x - 5 - 3x - 12 = 25 → 7x - 17 = 25 → 7x = 42 → x = 6.',
          B: 'Sign error distributing -3(+4): -3(+4) = -12, not +12.',
          C: 'Subtract 17 error: add 17 to 25 (42), don’t subtract 17 (8).',
          D: 'Check 5(7) - 3(8) = 11 ≠ 25.'
        },
        explain: '7x - 17 = 25 → 7x = 42 → x = 6.'
      },
      {
        num: 2, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Solve <span class="math">-6(x - 1) &le; -18</span>.',
        options: [
          { id: 'A', html: '<span class="math">x &ge; 4</span>' },
          { id: 'B', html: '<span class="math">x &le; 4</span>' },
          { id: 'C', html: '<span class="math">x &ge; 2</span>' },
          { id: 'D', html: '<span class="math">x &le; -2</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Dividing by -6 flips ≤ to ≥: x - 1 ≥ 3 → x ≥ 4.',
          B: 'Forgot to flip ≤ to ≥ when dividing by -6!',
          C: 'Add 1 to 3 (4), don’t subtract 1 (2).',
          D: 'Sign error dividing -18 by -6 (+3, not -3).'
        },
        explain: 'x - 1 ≥ 3 → x ≥ 4.'
      },
      {
        num: 3, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'The surface area of a rectangular prism with square base <span class="math">b</span> and height <span class="math">h</span> is <span class="math">S = 2b<sup>2</sup> + 4bh</span>. Solve for <span class="math">h</span> if <span class="math">b = 4</span>.',
        options: [
          { id: 'A', html: '<span class="math">h = ' + frac('S - 32', '16') + '</span>' },
          { id: 'B', html: '<span class="math">h = ' + frac('S + 32', '16') + '</span>' },
          { id: 'C', html: '<span class="math">h = ' + frac('S - 16', '16') + '</span>' },
          { id: 'D', html: '<span class="math">h = ' + frac('S - 32', '4') + '</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! S = 2(16) + 4(4)h = 32 + 16h → h = (S - 32)/16.',
          B: 'Subtract 32, do not add 32.',
          C: '2b² = 2(16) = 32, not 16.',
          D: '4bh = 4(4)h = 16h, not 4h.'
        },
        explain: 'S = 32 + 16h → h = (S - 32)/16.'
      },
      {
        num: 4, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Which step sequence correctly solves <span class="math">5(x - 3) - 8x &lt; 6</span>?',
        options: [
          { id: 'A', html: '<span class="math">5x - 15 - 8x &lt; 6 &rarr; -3x - 15 &lt; 6 &rarr; -3x &lt; 21 &rarr; x &gt; -7</span>' },
          { id: 'B', html: '<span class="math">5x - 15 - 8x &lt; 6 &rarr; -3x - 15 &lt; 6 &rarr; -3x &lt; 21 &rarr; x &lt; -7</span>' },
          { id: 'C', html: '<span class="math">5x - 15 - 8x &lt; 6 &rarr; -3x - 15 &lt; 6 &rarr; -3x &lt; -9 &rarr; x &gt; 3</span>' },
          { id: 'D', html: '<span class="math">5x - 3 - 8x &lt; 6 &rarr; -3x - 3 &lt; 6 &rarr; -3x &lt; 9 &rarr; x &gt; -3</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Distribute 5, combine -3x, add 15 (21), and divide by -3 flipping < to >.',
          B: 'Forgot to flip < to > when dividing by -3.',
          C: 'Add 15 to 6 (21), do not subtract 15 (-9).',
          D: 'Forgot to multiply 5 by -3 (-15).'
        },
        explain: '-3x - 15 < 6 → -3x < 21 → x > -7.'
      },
      {
        num: 5, section: 'sec1', multi: true, kind: 'mc',
        prompt: 'Choose <strong>EXACTLY 2</strong> equations used to solve <span class="math">5|x + 2| - 5 = 10x + 15</span>.',
        options: [
          { id: 'A', html: '<span class="math">x + 2 = 2x + 4</span>' },
          { id: 'B', html: '<span class="math">x + 2 = -2x - 4</span>' },
          { id: 'C', html: '<span class="math">x + 2 = -2x + 4</span>' },
          { id: 'D', html: '<span class="math">x - 2 = 2x + 4</span>' },
          { id: 'E', html: '<span class="math">x + 2 = 2x + 2</span>' }
        ],
        ans: ['A', 'B'],
        optionFeedback: {
          A: 'Correct! 5|x + 2| = 10x + 20 → |x + 2| = 2x + 4 → x + 2 = 2x + 4.',
          B: 'Correct! Case 2 negates both terms: x + 2 = -(2x + 4) = -2x - 4.',
          C: 'Negating +4 gives -4, not +4.',
          D: 'Keep x + 2 unchanged inside the bars.',
          E: 'Adding 5 to 15 gives 20, and 20/5 = 4 (not 2).'
        },
        explain: '|x + 2| = 2x + 4 gives x + 2 = 2x + 4 and x + 2 = -2x - 4.'
      },
      {
        num: 6, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Solve <span class="math">3|x - 1| + 3 = 6x - 9</span>.',
        options: [
          { id: 'A', html: '<span class="math">x = 3</span>' },
          { id: 'B', html: '<span class="math">x = ' + frac('5', '3') + '</span>' },
          { id: 'C', html: '<span class="math">x = 3</span> and <span class="math">x = ' + frac('5', '3') + '</span>' },
          { id: 'D', html: 'No solution' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! |x - 1| = 2x - 4 → Case 1 gives x = 3 (checks: 3|2|+3 = 9 and 6(3)-9 = 9). Case 2 gives x = 5/3, which is EXTRANEOUS (6(5/3)-9 = 1, while 3|2/3|+3 = 5).',
          B: 'Check x = 5/3 in the original equation: 3|5/3 - 1| + 3 = 5 while 6(5/3) - 9 = 1 (5 ≠ 1, extraneous!).',
          C: 'x = 5/3 is extraneous and must be rejected.',
          D: 'x = 3 checks out (9 = 9).'
        },
        explain: 'x = 3 is valid (9 = 9), while x = 5/3 is extraneous (5 ≠ 1).'
      },
      {
        num: 7, section: 'sec1', multi: false, kind: 'mc',
        prompt: '<strong>DELIVERY:</strong> A bakery delivers an average of 65 boxes per day, varying by up to 9 boxes. What is the range of daily deliveries <span class="math">x</span>?',
        options: [
          { id: 'A', html: '<span class="math">{x | 56 &le; x &le; 74}</span>' },
          { id: 'B', html: '<span class="math">{x | 56 &lt; x &lt; 74}</span>' },
          { id: 'C', html: '<span class="math">{x | 60.5 &le; x &le; 69.5}</span>' },
          { id: 'D', html: '<span class="math">{x | x &le; 56 or x &ge; 74}</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! 65 - 9 = 56 and 65 + 9 = 74 inclusive.',
          B: '"Up to 9" includes 9, so use ≤.',
          C: 'Do not halve 9.',
          D: 'Deliveries stay within 9 boxes of 65 (between 56 and 74).'
        },
        explain: '65 ± 9 gives {x | 56 ≤ x ≤ 74}.'
      },
      {
        num: 8, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Represent <span class="math">y - ' + frac('5', '2') + 'x = -3</span> in Standard Form <span class="math">Ax + By = C</span>.',
        options: [
          { id: 'A', html: '<span class="math">5x - 2y = 6</span>' },
          { id: 'B', html: '<span class="math">-5x + 2y = 6</span>' },
          { id: 'C', html: '<span class="math">5x - 2y = -3</span>' },
          { id: 'D', html: '<span class="math">-' + frac('5', '2') + 'x + y = -3</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Multiply by -2: -2y + 5x = 6 → 5x - 2y = 6.',
          B: 'Sign error on +6 when keeping -5x + 2y (right side would be -6).',
          C: 'Multiply -3 by -2 as well (+6).',
          D: 'Standard form requires integer coefficients.'
        },
        explain: '5x - 2y = 6.'
      },
      {
        num: 9, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Write <span class="math">6x - 4y = 12</span> in slope-intercept form.',
        options: [
          { id: 'A', html: '<span class="math">y = ' + frac('3', '2') + 'x - 3</span>' },
          { id: 'B', html: '<span class="math">y = -' + frac('3', '2') + 'x - 3</span>' },
          { id: 'C', html: '<span class="math">y = ' + frac('3', '2') + 'x + 3</span>' },
          { id: 'D', html: '<span class="math">y = ' + frac('2', '3') + 'x - 3</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! -4y = -6x + 12 → y = (3/2)x - 3.',
          B: 'Negatives cancel when dividing -6x by -4 (+3/2).',
          C: '+12 / -4 = -3, not +3.',
          D: 'Slope is 6/4 = 3/2, not 2/3.'
        },
        explain: '-4y = -6x + 12 → y = (3/2)x - 3.'
      },
      {
        num: 10, section: 'sec2', multi: true, kind: 'mc',
        prompt: 'Select ALL equations that model the line through <span class="math">(-1, 3)</span> and <span class="math">(3, 1)</span> shown below.',
        svgPrompt: { kind: 'linear', m: -0.5, b: 2.5, range: 5, points: [{x:-1,y:3},{x:3,y:1}] },
        options: [
          { id: 'A', html: '<span class="math">y - 1 = -' + frac('1', '2') + '(x - 3)</span>' },
          { id: 'B', html: '<span class="math">y - 3 = -' + frac('1', '2') + '(x + 1)</span>' },
          { id: 'C', html: '<span class="math">y + 1 = -' + frac('1', '2') + '(x + 3)</span>' },
          { id: 'D', html: '<span class="math">y - 1 = -2(x - 3)</span>' },
          { id: 'E', html: '<span class="math">y - 3 = -' + frac('1', '2') + '(x - 1)</span>' }
        ],
        ans: ['A', 'B'],
        optionFeedback: {
          A: 'Correct! m = (1 - 3)/(3 - (-1)) = -2/4 = -1/2, using (3, 1).',
          B: 'Correct! m = -1/2, using (-1, 3) → y - 3 = -½(x + 1).',
          C: 'For (3, 1), subtract 1 and 3: y - 1 and x - 3.',
          D: 'Slope is -2/4 = -1/2, not -2.',
          E: 'x - (-1) is x + 1, not x - 1.'
        },
        explain: 'Slope is -1/2; both (3, 1) and (-1, 3) yield A and B.'
      },
      {
        num: 11, section: 'sec2', multi: false, kind: 'mc',
        prompt: '<strong>POOL DRAIN:</strong> After 2 minutes, 160 gallons remain. After 6 minutes, 100 gallons remain (constant rate). Which equation models gallons <span class="math">g</span> at time <span class="math">t</span>?',
        options: [
          { id: 'A', html: '<span class="math">g = -15t + 190</span>' },
          { id: 'B', html: '<span class="math">g = -60t + 280</span>' },
          { id: 'C', html: '<span class="math">g = 15t + 130</span>' },
          { id: 'D', html: '<span class="math">g = -15t + 160</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! m = (100 - 160)/(6 - 2) = -60/4 = -15; 160 = -15(2) + b → b = 190.',
          B: 'Divide -60 by Δt = 4 minutes to get -15 gal/min.',
          C: 'Water is draining (decreasing), so slope must be negative.',
          D: '160 is at t = 2, not t = 0 (190).'
        },
        explain: 'g = -15t + 190.'
      },
      {
        num: 12, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Which system classification describes two lines with the <strong>same slope and different y-intercepts</strong>?',
        options: [
          { id: 'A', html: 'Inconsistent (no solutions)' },
          { id: 'B', html: 'Consistent and Independent (one solution)' },
          { id: 'C', html: 'Consistent and Dependent (infinitely many solutions)' },
          { id: 'D', html: 'Undefined' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Same slope + different intercepts = parallel lines = Inconsistent (0 solutions).',
          B: 'Independent lines have different slopes and cross once.',
          C: 'Dependent lines have the same slope AND same y-intercept.',
          D: 'Parallel lines form an Inconsistent system.'
        },
        explain: 'Parallel lines are Inconsistent.'
      },
      {
        num: 13, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'If <span class="math">2x + 5y = 19</span> and <span class="math">x = 8 - y</span>, find <span class="math">x</span> and <span class="math">y</span>.',
        options: [
          { id: 'A', html: '<span class="math">x = 7, y = 1</span>' },
          { id: 'B', html: '<span class="math">x = 1, y = 7</span>' },
          { id: 'C', html: '<span class="math">x = 5, y = 3</span>' },
          { id: 'D', html: '<span class="math">x = 9, y = -1</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! 2(8 - y) + 5y = 19 → 16 + 3y = 19 → y = 1, x = 8 - 1 = 7.',
          B: 'Swapped x and y! Check 2(1) + 5(7) = 37 ≠ 19.',
          C: 'Check 2(5) + 5(3) = 25 ≠ 19.',
          D: 'Sign error solving 3y = 3.'
        },
        explain: '16 + 3y = 19 → y = 1, x = 7.'
      },
      {
        num: 14, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Solve in fraction form: <br><span class="math">4x + 3y = 2</span><br><span class="math">3x - 6y = 5</span>',
        options: [
          { id: 'A', html: '<span class="math">(' + frac('9', '11') + ', -' + frac('14', '33') + ')</span>' },
          { id: 'B', html: '<span class="math">(' + frac('9', '11') + ', ' + frac('14', '33') + ')</span>' },
          { id: 'C', html: '<span class="math">(-' + frac('14', '33') + ', ' + frac('9', '11') + ')</span>' },
          { id: 'D', html: '<span class="math">(' + frac('7', '11') + ', -' + frac('2', '11') + ')</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Multiply top by 2: 8x + 6y = 4; add to 3x - 6y = 5 → 11x = 9 → x = 9/11, 3y = 2 - 36/11 = -14/11 → y = -14/33.',
          B: 'Sign error solving 3y = -14/11 (y is negative).',
          C: 'Reversed (y, x) instead of (x, y).',
          D: 'Check 4(7/11) + 3(-2/11) = 22/11 = 2, BUT 3(7/11) - 6(-2/11) = 33/11 = 3 ≠ 5.'
        },
        explain: '11x = 9 → x = 9/11; y = -14/33.'
      },
      {
        num: 15, section: 'sec3', multi: false, kind: 'mc',
        prompt: '<strong>BUSINESS:</strong> Priya sells hoodies. Income is <span class="math">y = 32x - 210</span> and costs are <span class="math">y = 17x + 240</span>. How many hoodies to break even?',
        options: [
          { id: 'A', html: '30' },
          { id: 'B', html: '2' },
          { id: 'C', html: '450' },
          { id: 'D', html: '9' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! 32x - 210 = 17x + 240 → 15x = 450 → x = 30.',
          B: 'Add 210 to 240 (450), don’t subtract 210 (30).',
          C: '450 is 15x—divide by 15.',
          D: 'Subtract 17x from 32x (15x), don’t add them (49x).'
        },
        explain: '15x = 450 → x = 30 hoodies.'
      },
      {
        num: 16, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Complete the inequalities for the shaded overlap containing <span class="math">(4, 2)</span> bounded by dashed lines <span class="math">x - 2y = -1</span> and <span class="math">x + y = 5</span>:',
        svgPrompt: {
          kind: 'sysIneq', range: 5,
          l1: { a: 1, b: -2, c: -1, op: '>', dashed: true },
          l2: { a: 1, b: 1, c: 5, op: '>', dashed: true }
        },
        options: [
          { id: 'A', html: '<span class="math">x - 2y &gt; -1</span> and <span class="math">x + y &gt; 5</span>' },
          { id: 'B', html: '<span class="math">x - 2y &lt; -1</span> and <span class="math">x + y &gt; 5</span>' },
          { id: 'C', html: '<span class="math">x - 2y &gt; -1</span> and <span class="math">x + y &lt; 5</span>' },
          { id: 'D', html: '<span class="math">x - 2y &lt; -1</span> and <span class="math">x + y &lt; 5</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! At (4, 2): 4 - 4 = 0 > -1 (TRUE) and 4 + 2 = 6 > 5 (TRUE).',
          B: 'At (4, 2): 0 is NOT < -1.',
          C: 'At (4, 2): 6 is NOT < 5.',
          D: 'Both inequalities are reversed.'
        },
        explain: 'Testing (4, 2) gives 0 > -1 and 6 > 5.'
      },
      {
        num: 17, section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
        prompt: 'Which graph represents <span class="math">2x - 3y &le; 3</span> and <span class="math">x &gt; -2</span>?',
        options: [
          {
            id: 'A',
            svg: {
              kind: 'sysIneq', range: 5,
              l1: { a: 2, b: -3, c: 3, op: '<=', dashed: false },
              l2: { a: 1, b: 0, c: -2, op: '>', dashed: true }
            }
          },
          {
            id: 'B',
            svg: {
              kind: 'sysIneq', range: 5,
              l1: { a: 2, b: -3, c: 3, op: '>=', dashed: false },
              l2: { a: 1, b: 0, c: -2, op: '>', dashed: true }
            }
          },
          {
            id: 'C',
            svg: {
              kind: 'sysIneq', range: 5,
              l1: { a: 2, b: -3, c: 3, op: '<=', dashed: true },
              l2: { a: 1, b: 0, c: -2, op: '>', dashed: true }
            }
          },
          {
            id: 'D',
            svg: {
              kind: 'sysIneq', range: 5,
              l1: { a: 2, b: -3, c: 3, op: '<=', dashed: false },
              l2: { a: 1, b: 0, c: -2, op: '<', dashed: true }
            }
          }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! 2x - 3y ≤ 3 is solid shaded above (includes (0,0)), and x > -2 is dashed shaded right.',
          B: 'Flip ≤ when dividing by -3 (y ≥ ⅔x - 1 shades above, not below).',
          C: '2x - 3y ≤ 3 has ≤, so it must be SOLID.',
          D: 'x > -2 shades RIGHT of -2, not left.'
        },
        explain: 'Solid above y = ⅔x - 1 and dashed right of x = -2.'
      },
      {
        num: 18, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Which graph description matches <span class="math">x + y &gt; 4</span> and <span class="math">x + y &gt; -2</span>?',
        options: [
          { id: 'A', html: 'Dashed parallel lines with overlap strictly ABOVE <span class="math">x + y = 4</span>' },
          { id: 'B', html: 'Dashed parallel lines shaded BETWEEN them' },
          { id: 'C', html: 'Dashed parallel lines with overlap strictly BELOW <span class="math">x + y = -2</span>' },
          { id: 'D', html: 'Solid parallel lines shaded ABOVE <span class="math">x + y = 4</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Anything > 4 is automatically > -2, so the overlap is everything above x + y = 4.',
          B: 'Between -2 and 4 fails x + y > 4.',
          C: 'Below -2 fails both inequalities.',
          D: 'Strict > requires DASHED lines.'
        },
        explain: 'Overlap of x + y > 4 and x + y > -2 is x + y > 4 (dashed, above).'
      },
      {
        num: 19, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Solve the 3×3 system:<br><span class="math">x + y + z = 9<br>x - y + z = 1<br>x + y - z = 3</span>',
        options: [
          { id: 'A', html: '(2, 4, 3)' },
          { id: 'B', html: '(3, 4, 2)' },
          { id: 'C', html: '(2, 3, 4)' },
          { id: 'D', html: '(4, 2, 3)' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Eq1 - Eq3 gives 2z = 6 → z = 3; Eq1 - Eq2 gives 2y = 8 → y = 4; x = 9 - 4 - 3 = 2.',
          B: 'Swapped x and z (check Eq3: 3 + 4 - 2 = 5 ≠ 3).',
          C: 'Swapped y and z (check Eq2: 2 - 3 + 4 = 3 ≠ 1).',
          D: 'Check Eq2: 4 - 2 + 3 = 5 ≠ 1.'
        },
        explain: 'z = 3, y = 4, x = 2 → (2, 4, 3).'
      },
      {
        num: 20, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Solve <span class="math">|2x + 6| - 3 &gt; 5</span>.',
        options: [
          { id: 'A', html: '<span class="math">x &lt; -7 or x &gt; 1</span>' },
          { id: 'B', html: '<span class="math">-7 &lt; x &lt; 1</span>' },
          { id: 'C', html: '<span class="math">x &le; -7 or x &ge; 1</span>' },
          { id: 'D', html: '<span class="math">x &lt; -1 or x &gt; 7</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! |2x + 6| > 8 → 2x + 6 < -8 (x < -7) or 2x + 6 > 8 (x > 1).',
          B: 'Greater-than (> "greatOR") gives outward OR rays.',
          C: 'Strict > requires < and >, not ≤ and ≥.',
          D: 'Sign error subtracting 6 from -8 and +8.'
        },
        explain: '|2x + 6| > 8 gives x < -7 or x > 1.'
      }
    ]
  }
};



  return MOD2;
})();

const MOD3 = (() => {
// Module 3: Quadratic Functions
// Preserves the attached Module 3 applet wholesale (all 30 practice problems, 30 section quiz items,
// 20 Practice Test A items, 20 Practice Test B items, and 11 manipulative tools), enriched with
// per-choice error-derived feedback pointers, plus a brand-new 15-question Diagnostic Test.

const frac = (n, d) => `<span class="frac"><span>${n}</span><span>${d}</span></span>`;
const rad = (n) => `<span class="rad"><span class="rad-sign">&radic;</span><span class="rad-body">${n}</span></span>`;
const MOD3 = {
  id: 'mod3',
  number: 3,
  title: 'Module 3: Quadratic Functions',
  shortTitle: 'Quadratic Functions',
  subtitle: 'Features, factoring, complex square roots, completing the square, quadratic formula, graphing & inequalities.',
  topTraps: [
    { title: 'Highest/Lowest Point', desc: 'Find x = -b/(2a), then plug x back in for y.' },
    { title: '"Select All" Questions', desc: 'Test every choice A–D before answering.' },
    { title: 'Quadratic Formula & b² - 4ac', desc: 'Make it equal 0 first. Put ( ) around negative b.' },
    { title: 'Factoring with x³', desc: 'Pull out number + x, then factor the ( ) left over.' },
    { title: 'Graphing & Shading', desc: 'Center the vertex, check Solid/Dashed, then test (0, 0).' }
  ],
  checklistItems: [
    'Make equation = 0 before picking a, b, c',
    'Plug x = -b/(2a) back in for Max/Min (y)',
    'Put VERTEX in the center of 5-point tables',
    'Check SOLID (≤, ≥) vs. DASHED (<, >) + test (0, 0)',
    'Check ALL choices A–D on "Select all"'
  ],
  sections: [
    {
      id: 'sec1',
      title: '01 · Features, Forms & Slope',
      subtitle: 'Use the tool on the left to solve each question on the right.',
      concepts: [
        { id: 'c1_features', label: '1. Features & Roots', manipId: 'm3_features', qIds: ['p1_1', 'p1_2', 'p1_3'] },
        { id: 'c1_maxmin', label: '2. Highest/Lowest Point', manipId: 'm3_maxmin', qIds: ['p1_4', 'p1_5', 'p1_6'] },
        { id: 'c1_forms', label: '3. 2×2 Box & Forms', manipId: 'm3_forms', qIds: ['p1_7', 'p1_8'] },
        { id: 'c1_aroc', label: '4. Slope (AROC)', manipId: 'm3_aroc', qIds: ['p1_9', 'p1_10'] }
      ],
      practice: [
        {
          id: 'p1_1',
          tag: 'Vertex Form Features',
          prompt: 'For <span class="math">f(x) = -2(x - 3)<sup>2</sup> + 8</span>, identify the vertex, direction of opening, and number of real solutions (x-intercepts).',
          type: 'multi_input',
          fields: [
            { key: 'vx', label: 'Vertex x (h)', placeholder: 'x', ans: 3 },
            { key: 'vy', label: 'Vertex y (k)', placeholder: 'y', ans: 8 },
            { key: 'open', label: 'Opens', kind: 'select', options: ['', 'upward', 'downward'], ans: 'downward' },
            { key: 'real', label: '# Real Solutions', kind: 'select', options: ['', '0', '1', '2'], ans: '2' }
          ],
          hint: 'In y = a(x - h)² + k, the sign inside (x - 3) flips, so vertex = (3, 8). Since a = -2 < 0, it opens down from 8 and crosses the x-axis twice.',
          explain: 'Vertex = (3, 8). Since a = -2 < 0, it opens down from 8 and crosses the x-axis 2 times.'
        },
        {
          id: 'p1_2',
          tag: 'Reading Standard Form Signs',
          prompt: 'For <span class="math">y = ax<sup>2</sup> + bx + c</span> with <span class="math">a &gt; 0</span> and <span class="math">c &lt; 0</span>, pick its features.',
          type: 'multi_input',
          fields: [
            { key: 'open', label: 'Opens', kind: 'select', options: ['', 'upward', 'downward'], ans: 'upward' },
            { key: 'yint', label: 'y-intercept', kind: 'select', options: ['', 'positive', 'negative', 'zero'], ans: 'negative' },
            { key: 'real', label: '# x-intercepts', kind: 'select', options: ['', '0', '1', '2'], ans: '2' }
          ],
          hint: 'Like b in y = mx + b, c is the y-intercept. It starts below 0 (c < 0) and opens UP (a > 0).',
          explain: 'Starts below the x-axis (c < 0) and opens up (a > 0), so it crosses the x-axis 2 times.'
        },
        {
          id: 'p1_3',
          tag: 'Axis of Symmetry from Roots',
          prompt: 'A parabola crosses the x-axis at <span class="math">x = -2</span> and <span class="math">x = 8</span>. Find the axis of symmetry (middle line) and what MUST be true.',
          type: 'multi_input',
          fields: [
            { key: 'axis', label: 'Axis of symmetry x =', placeholder: 'x', ans: 3 },
            { key: 'truth', label: 'Must be true', kind: 'select', options: ['', 'Axis must be x = 3', 'Vertex y must be negative', 'Opens upward'], ans: 'Axis must be x = 3' }
          ],
          hint: 'Average the roots: (-2 + 8) / 2. Use Roots Midpoint on the left—both up and down curves can share these roots.',
          explain: 'x = (-2 + 8) / 2 = 3. The curve could open up or down, so only x = 3 is guaranteed.'
        },
        {
          id: 'p1_4',
          tag: 'Finding Maximum or Minimum',
          prompt: 'Determine whether <span class="math">y = x<sup>2</sup> - 8x + 11</span> has a maximum or minimum value, then find its x-coordinate and maximum/minimum value (y).',
          type: 'two_box_maxmin',
          a: 1, b: -8, c: 11,
          ansType: 'Minimum', ansX: 4, ansY: -5,
          hint: 'First find x = -(-8) / (2·1) = 4. Then plug x = 4 in → y = (4)² - 8(4) + 11.',
          trapVal: 4,
          trapMsg: 'x = 4 is only where it happens. Plug x = 4 back in for y!',
          explain: 'a = 1 > 0 → Minimum. x = 4, y = 16 - 32 + 11 = -5.'
        },
        {
          id: 'p1_5',
          tag: 'Finding Maximum or Minimum',
          prompt: 'Determine whether <span class="math">y = -2x<sup>2</sup> + 8x + 3</span> has a maximum or minimum value, then find its x-coordinate and maximum/minimum value (y).',
          type: 'two_box_maxmin',
          a: -2, b: 8, c: 3,
          ansType: 'Maximum', ansX: 2, ansY: 11,
          hint: 'a = -2 < 0 → Maximum. First find x = -8 / (2·-2) = 2, then plug x = 2 in for y.',
          trapVal: 2,
          trapMsg: 'x = 2 is only the x-value. Plug x = 2 back in to get y = 11!',
          explain: 'a = -2 < 0 → Maximum. x = 2, y = -2(4) + 8(2) + 3 = 11.'
        },
        {
          id: 'p1_6',
          tag: 'Spot the Mistake',
          prompt: 'For <span class="math">y = 2x<sup>2</sup> - 12x + 11</span>, a student got <span class="math">x = 3</span> and wrote "Minimum = 3." Find the true minimum value.',
          type: 'multi_input',
          fields: [
            { key: 'kind', label: 'Max or Min', kind: 'select', options: ['', 'Minimum', 'Maximum'], ans: 'Minimum' },
            { key: 'val', label: 'True value (y)', placeholder: 'y', ans: -7 }
          ],
          hint: 'Plug x = 3 into y = 2(3)² - 12(3) + 11.',
          trapField: 'val',
          trapVal: 3,
          trapMsg: 'That is x = 3! Plug x = 3 in to find y.',
          explain: 'y = 2(9) - 36 + 11 = -7. True Minimum = -7.'
        },
        {
          id: 'p1_7',
          tag: 'Area Model → Standard Form',
          prompt: 'Rewrite <span class="math">y + 3 = 3(2x - 1)<sup>2</sup> + 5</span> in standard form <span class="math">y = ax<sup>2</sup> + bx + c</span>.',
          type: 'area_box_std',
          boxLabels: { top: ['2x', '-1'], side: ['2x', '-1'] },
          boxAns: ['4x^2', '-2x', '-2x', '1'],
          stdAns: { a: 12, b: -12, c: 5 },
          hint: 'Box: 4x² - 4x + 1 → × 3: 12x² - 12x + 3 → + 5 → subtract 3.',
          explain: '3(4x² - 4x + 1) + 5 - 3 = 12x² - 12x + 5.'
        },
        {
          id: 'p1_8',
          tag: 'Check Every Choice (A–D)',
          prompt: 'Which equations have a vertex of <span class="math">(2, -5)</span>? Pick YES or NO for each.',
          type: 'choice_grid',
          choices: [
            { letter: 'A', eq: 'y = (x - 2)² - 5', ans: 'YES' },
            { letter: 'B', eq: 'y = x² - 4x - 1', ans: 'YES' },
            { letter: 'C', eq: 'y = (x + 2)² - 5', ans: 'NO' },
            { letter: 'D', eq: 'y = 3(x - 2)² - 5', ans: 'YES' }
          ],
          hint: 'Check A–D with the Vertex Checker. For B: x = 4/2 = 2, y = 4 - 8 - 1 = -5.',
          explain: 'A, B, and D have vertex (2, -5). C has vertex (-2, -5).'
        },
        {
          id: 'p1_9',
          tag: 'Slope Between Two Points (AROC)',
          prompt: 'Find the average rate of change (slope) of <span class="math">f(x) = x<sup>2</sup> - 3x - 4</span> over <span class="math">[-2, 4]</span>.',
          type: 'aroc_steps',
          x1: -2, x2: 4,
          ansF1: 6, ansF2: 0, ansAroc: -1,
          hint: 'Use slope: [f(4) - f(-2)] / [4 - (-2)]. Wrap -2 in ( ).',
          explain: 'f(-2) = 6, f(4) = 0. Slope = (0 - 6) / (4 - (-2)) = -1.'
        },
        {
          id: 'p1_10',
          tag: 'Slope Between Two Points (AROC)',
          prompt: 'Find the average rate of change (slope) of <span class="math">g(x) = -2x<sup>2</sup> + 5x + 1</span> over <span class="math">[-1, 3]</span>.',
          type: 'aroc_steps',
          x1: -1, x2: 3,
          ansF1: -6, ansF2: -2, ansAroc: 1,
          hint: 'g(-1) = -2(-1)² + 5(-1) + 1 = -6. g(3) = -2. Watch minus-a-negative: [-2 - (-6)] / [3 - (-1)].',
          explain: 'g(-1) = -6, g(3) = -2. Slope = (-2 - (-6)) / (3 - (-1)) = 1.'
        }
      ],
      quiz: [
        {
          id: 'q1_1', multi: true, kind: 'mc',
          prompt: 'Which of the following equations will have a <strong>minimum AND 2 real solutions (x-intercepts)</strong>? Select all that apply.',
          options: [
            { id: 'A', html: '<span class="math">y = 3(x - 2)<sup>2</sup> - 7</span>' },
            { id: 'B', html: '<span class="math">y = -2(x + 1)<sup>2</sup> + 5</span>' },
            { id: 'C', html: '<span class="math">y = 5(x + 4)<sup>2</sup> + 1</span>' },
            { id: 'D', html: '<span class="math">y = (x + 3)<sup>2</sup> - 4</span>' },
            { id: 'E', html: 'None of these' }
          ],
          ans: ['A', 'D'],
          optionFeedback: {
            A: 'Correct! a = 3 > 0 gives a minimum, and vertex y = -7 < 0 puts the vertex below the x-axis so it crosses twice.',
            B: 'Watch a = -2: a negative leading coefficient opens DOWNWARD, so this parabola has a MAXIMUM, not a minimum.',
            C: 'Watch k = +1: although a = 5 > 0 gives a minimum, the vertex (-4, 1) is ABOVE the x-axis and opens up, so it has 0 real solutions.',
            D: 'Correct! a = 1 > 0 gives a minimum, and vertex y = -4 < 0 gives 2 x-intercepts.',
            E: 'Incorrect—both A and D open upward (minimum) and have negative vertex y-values (2 x-intercepts).'
          },
          explain: 'A minimum requires a > 0 (eliminates B). Two real solutions when opening upward requires the vertex k < 0 (below the x-axis): A has k = -7 and D has k = -4.'
        },
        {
          id: 'q1_2', multi: false, kind: 'mc',
          prompt: 'Given <span class="math">f(x) = x<sup>2</sup> - 4x + 2</span>, find the average rate of change over the interval <span class="math">[-2, 1]</span>.',
          options: [
            { id: 'A', html: '5' },
            { id: 'B', html: '-5' },
            { id: 'C', html: frac('-13', '3') },
            { id: 'D', html: '-3' },
            { id: 'E', html: 'None of these' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'Sign error in slope order: you computed (f(-2) - f(1)) / (1 - (-2)) = +15/3 instead of keeping matching order (f(1) - f(-2)) / (1 - (-2)).',
            B: 'Correct! f(-2) = 14, f(1) = -1, and (-1 - 14) / (1 - (-2)) = -15 / 3 = -5.',
            C: 'Sign error evaluating f(-2): (-2)² is +4, not -4! Doing -4 + 8 + 2 gives 6 instead of 14, or dropping parentheses gave a wrong f(-2).',
            D: 'Check your denominator: 1 - (-2) = 3, not 5 (and verify f(-2) = 14).',
            E: 'The exact answer (-5) is listed among the choices—recheck (-1 - 14) / (1 - (-2)).'
          },
          explain: 'f(-2) = (-2)² - 4(-2) + 2 = 14. f(1) = 1 - 4 + 2 = -1. AROC = (-1 - 14) / (1 - (-2)) = -15 / 3 = -5.'
        },
        {
          id: 'q1_3', multi: true, kind: 'mc', graphOptions: true,
          prompt: 'Which graph(s) below represent equations with <strong>positive a, positive c, and 0 real solutions (no x-intercepts)</strong>? Select all that apply.',
          options: [
            { id: 'A', svg: { a: 0.5, b: -2, c: 3, range: 5 } },
            { id: 'B', svg: { a: 0.5, b: 2, c: -1, range: 5 } },
            { id: 'C', svg: { a: -0.5, b: 1, c: 1.5, range: 5 } },
            { id: 'D', svg: { a: 1, b: 2, c: 2, range: 5 } }
          ],
          ans: ['A', 'D'],
          optionFeedback: {
            A: 'Correct! Opens upward (a > 0), y-intercept at (0, 3) (c > 0), and stays above the x-axis (0 real solutions).',
            B: 'Graph B crosses the y-axis BELOW 0 (c < 0) and crosses the x-axis twice (2 real solutions), failing both c > 0 and 0 real solutions.',
            C: 'Graph C opens DOWNWARD, which means a < 0 (not positive a), and crosses the x-axis twice.',
            D: 'Correct! Opens upward (a > 0), y-intercept at (0, 2) (c > 0), and never touches the x-axis (0 real solutions).'
          },
          explain: 'Graphs A and D open upward (a > 0), cross the y-axis above 0 (c > 0), and sit entirely above the x-axis (0 real solutions).'
        },
        {
          id: 'q1_4', multi: true, kind: 'mc',
          prompt: 'Which equations result in a parabola with a vertex of <span class="math">(-3, 4)</span>? Select all that apply.',
          options: [
            { id: 'A', html: '<span class="math">y = (x + 3)<sup>2</sup> + 4</span>' },
            { id: 'B', html: '<span class="math">y = (x + 1)(x + 5)</span>' },
            { id: 'C', html: '<span class="math">y = (x - 3)<sup>2</sup> - 4</span>' },
            { id: 'D', html: '<span class="math">y = 2x<sup>2</sup> + 12x + 22</span>' },
            { id: 'E', html: 'None of these' }
          ],
          ans: ['A', 'D'],
          optionFeedback: {
            A: 'Correct! In vertex form y = (x - h)² + k, (x + 3) gives h = -3 and +4 gives k = 4.',
            B: 'Check the y-coordinate! Roots -1 and -5 give x = -3, but plugging x = -3 into (x+1)(x+5) gives (-2)(2) = -4, not +4.',
            C: 'Both vertex signs are flipped: (x - 3)² - 4 has vertex (+3, -4), not (-3, 4).',
            D: 'Correct! x = -12/(2·2) = -3, and y = 2(-3)² + 12(-3) + 22 = 18 - 36 + 22 = 4.',
            E: 'Incorrect—both A and D have vertex (-3, 4).'
          },
          explain: 'A is vertex form (-3, 4). B has vertex (-3, -4). C has vertex (3, -4). D has x = -12/4 = -3 and y = 2(9) - 36 + 22 = 4.'
        },
        {
          id: 'q1_5', multi: false, kind: 'mc',
          prompt: 'If a parabola has x-intercepts (real solutions) at <span class="math">x = -4</span> and <span class="math">x = 10</span>, which statement MUST be true?',
          options: [
            { id: 'A', html: 'The vertex must be in Quadrant IV.' },
            { id: 'B', html: 'The axis of symmetry must be <span class="math">x = 3</span>.' },
            { id: 'C', html: 'The y-intercept must be negative.' },
            { id: 'D', html: 'The axis of symmetry must be <span class="math">x = 7</span>.' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'Because we do not know whether the parabola opens up or down, the vertex could be in Quadrant I (y > 0) or Quadrant IV (y < 0).',
            B: 'Correct! The axis of symmetry is always the midpoint of the two x-intercepts: (-4 + 10) / 2 = 3.',
            C: 'If the parabola opens downward between -4 and 10, its y-intercept is positive—so negative y-intercept is not guaranteed.',
            D: 'You subtracted half-distance (10 - (-4))/2 = 7 instead of averaging the two roots (-4 + 10)/2 = 3.'
          },
          explain: 'The axis of symmetry is the midpoint of the roots: (-4 + 10) / 2 = 3.'
        },
        {
          id: 'q1_6', multi: false, kind: 'mc',
          prompt: 'Rewrite <span class="math">y - 5 = -2(x + 4)<sup>2</sup> + 7</span> in standard form.',
          options: [
            { id: 'A', html: '<span class="math">y = -2x<sup>2</sup> - 16x - 20</span>' },
            { id: 'B', html: '<span class="math">y = -2x<sup>2</sup> - 16x - 30</span>' },
            { id: 'C', html: '<span class="math">y = -2x<sup>2</sup> - 30</span>' },
            { id: 'D', html: '<span class="math">y = 4x<sup>2</sup> + 32x + 76</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! -2(x² + 8x + 16) + 7 + 5 = -2x² - 16x - 32 + 12 = -2x² - 16x - 20.',
            B: 'Sign error moving -5 across the equals sign: you subtracted 5 (-25 - 5 = -30) instead of adding 5 (-25 + 5 = -20).',
            C: 'You squared each term separately ((x+4)² ≠ x²+16) and dropped the middle 16x term, plus subtracted 5 instead of adding 5.',
            D: 'Order of operations mistake: you distributed -2 inside (x+4) BEFORE squaring, giving (-2x-8)² = 4x²+32x+64.'
          },
          explain: '(x + 4)² = x² + 8x + 16. Multiply by -2: -2x² - 16x - 32. Add 7 and 5 → -2x² - 16x - 20.'
        },
        {
          id: 'q1_7', multi: false, kind: 'mc',
          prompt: 'Determine if <span class="math">y = -3x<sup>2</sup> + 12x - 7</span> has a max or min, then calculate its value.',
          options: [
            { id: 'A', html: 'Maximum, 2' },
            { id: 'B', html: 'Minimum, 2' },
            { id: 'C', html: 'Maximum, 5' },
            { id: 'D', html: 'Minimum, 5' },
            { id: 'E', html: 'Maximum, -7' }
          ],
          ans: ['C'],
          optionFeedback: {
            A: 'x = 2 is only WHERE the maximum occurs (the axis of symmetry). Plug x = 2 back into y to get the maximum value.',
            B: 'Two mistakes: a = -3 < 0 means Maximum (not Minimum), and 2 is the x-coordinate instead of y.',
            C: 'Correct! a = -3 < 0 gives a Maximum; x = -12/(2·-3) = 2; y = -3(4) + 24 - 7 = 5.',
            D: 'You found the right y-value (5), but a = -3 < 0 opens downward, making the vertex a Maximum.',
            E: '-7 is the y-intercept c (at x = 0), not the vertex maximum value (at x = 2).'
          },
          explain: 'a = -3 < 0 → Maximum. x = -12 / (2·-3) = 2. Plug in x = 2: y = -3(4) + 12(2) - 7 = 5.'
        },
        {
          id: 'q1_8', multi: false, kind: 'mc',
          prompt: 'Determine if <span class="math">y = 4x<sup>2</sup> + 16x + 9</span> has a max or min, then calculate its value.',
          options: [
            { id: 'A', html: 'Minimum, -2' },
            { id: 'B', html: 'Maximum, -7' },
            { id: 'C', html: 'Minimum, -7' },
            { id: 'D', html: 'Minimum, 9' }
          ],
          ans: ['C'],
          optionFeedback: {
            A: '-2 is only the x-coordinate of the vertex. Plug x = -2 into 4x² + 16x + 9 to find the minimum y-value.',
            B: 'Value -7 is right, but a = 4 > 0 opens upward so the vertex is a Minimum, not a Maximum.',
            C: 'Correct! a = 4 > 0 → Minimum; x = -16/8 = -2; y = 4(4) + 16(-2) + 9 = -7.',
            D: '9 is the y-intercept c at x = 0, not the minimum value at x = -2.'
          },
          explain: 'a = 4 > 0 → Minimum. x = -16 / 8 = -2. Plug in x = -2: y = 4(4) + 16(-2) + 9 = -7.'
        },
        {
          id: 'q1_9', multi: false, kind: 'mc',
          prompt: 'Rewrite <span class="math">y + 6 = (3x + 2)<sup>2</sup> - 10</span> in standard form.',
          options: [
            { id: 'A', html: '<span class="math">y = 9x<sup>2</sup> + 12x - 12</span>' },
            { id: 'B', html: '<span class="math">y = 9x<sup>2</sup> + 12x</span>' },
            { id: 'C', html: '<span class="math">y = 9x<sup>2</sup> - 12</span>' },
            { id: 'D', html: '<span class="math">y = 3x<sup>2</sup> + 12x - 12</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! (3x+2)² = 9x² + 12x + 4; subtracting 10 gives -6, and subtracting 6 from both sides gives -12.',
            B: 'Sign error moving +6: you added 6 (+4 - 10 + 6 = 0) instead of subtracting 6 (-6 - 6 = -12).',
            C: 'You forgot the middle 2ab = 12x term when expanding (3x+2)².',
            D: 'You forgot to square the 3 in (3x)² = 9x².'
          },
          explain: '(3x + 2)² = 9x² + 12x + 4. Subtract 10 → 9x² + 12x - 6. Subtract 6 from both sides → y = 9x² + 12x - 12.'
        },
        {
          id: 'q1_10', multi: false, kind: 'mc',
          prompt: 'Find the average rate of change of <span class="math">h(x) = 3x<sup>2</sup> - 6x + 2</span> over <span class="math">[0, 4]</span>.',
          options: [
            { id: 'A', html: '24' },
            { id: 'B', html: '6' },
            { id: 'C', html: '-6' },
            { id: 'D', html: frac('1', '6') }
          ],
          ans: ['B'],
          optionFeedback: {
            A: '24 is only the total change h(4) - h(0) = 26 - 2. Remember to divide by (4 - 0) = 4!',
            B: 'Correct! h(0) = 2, h(4) = 26, and (26 - 2)/(4 - 0) = 24/4 = 6.',
            C: 'Sign error: you flipped the numerator or denominator order, getting (2 - 26)/(4 - 0) = -6.',
            D: 'You inverted the slope fraction as Δx / Δy = 4 / 24 instead of Δy / Δx = 24 / 4.'
          },
          explain: 'h(0) = 2. h(4) = 3(16) - 24 + 2 = 26. AROC = (26 - 2) / (4 - 0) = 24 / 4 = 6.'
        }
      ]
    },
    {
      id: 'sec2',
      title: '02 · Factoring, Square Roots & Formulas',
      subtitle: 'Use the tool on the left to test factors, roots, and formulas.',
      concepts: [
        { id: 'c2_factor', label: '1. Factoring & GCF', manipId: 'm3_factor', qIds: ['p2_1', 'p2_2', 'p2_3', 'p2_4'] },
        { id: 'c2_complex', label: '2. Square Roots with i', manipId: 'm3_complex', qIds: ['p2_5', 'p2_6'] },
        { id: 'c2_cts', label: '3. Completing Square', manipId: 'm3_cts', qIds: ['p2_7', 'p2_8'] },
        { id: 'c2_qf', label: '4. Quadratic Formula', manipId: 'm3_qf', qIds: ['p2_9', 'p2_10'] }
      ],
      practice: [
        {
          id: 'p2_1', tag: 'X-Puzzle & Box Factoring',
          prompt: 'Solve <span class="math">6x<sup>2</sup> + 13x - 5 = 0</span> using the X-puzzle (a·c, b) and setting each factor equal to 0.',
          type: 'factoring_ac', a: 6, b: 13, c: -5, ansAC: -30, ansB: 13, ansR1: -2.5, ansR2: 1/3,
          hint: 'a·c = -30, b = 13 → +15 and -2. Factors to (2x + 5)(3x - 1) = 0.',
          explain: '(2x + 5)(3x - 1) = 0 → x = -5/2 and x = 1/3.'
        },
        {
          id: 'p2_2', tag: 'Pull Out GCF First',
          prompt: 'Solve <span class="math">10x<sup>2</sup> - 5x - 15 = 0</span>. Pull out the Greatest Common Factor (GCF) first!',
          type: 'factoring_gcf', ansGCF: '5', ansR1: 1.5, ansR2: -1,
          hint: 'GCF is 5 → 5(2x² - x - 3) = 0 → 5(2x - 3)(x + 1) = 0.',
          explain: '5(2x - 3)(x + 1) = 0 → x = 3/2 and x = -1.'
        },
        {
          id: 'p2_3', tag: 'Factoring with x in Every Term',
          prompt: 'Factor completely: <span class="math">16x<sup>3</sup> + 24x<sup>2</sup> - 40x</span>.',
          type: 'cubic_factor', coeffs: [16, 24, -40, 0],
          hint: 'Pull out 8x first: 8x(2x² + 3x - 5). Then factor the inside part.',
          explain: '8x(2x + 5)(x - 1).'
        },
        {
          id: 'p2_4', tag: 'Finish the Factoring',
          prompt: 'A student stopped at <span class="math">4x(2x<sup>2</sup> - 3x - 5)</span>. Write the completely factored expression (keep the <span class="math">4x</span> GCF in front).',
          type: 'cubic_factor', coeffs: [8, -12, -20, 0],
          hint: 'Keep 4x in front. For 2x² - 3x - 5, a·c = -10 and b = -3 → -5 and +2.',
          explain: '4x(2x - 5)(x + 1).'
        },
        {
          id: 'p2_5', tag: 'Square Roots with i',
          prompt: 'Solve <span class="math">3(x<sup>2</sup> + 2) = -54</span> in simplest radical form (include ± and i).',
          type: 'complex_sqrt', ansX2: -20,
          hint: 'Divide by 3 → x² + 2 = -18 → x² = -20. Split 20 = 4 · 5, pull out 2 and i.',
          explain: 'x² = -20 → x = ±2i√5.'
        },
        {
          id: 'p2_6', tag: 'Square Roots with i',
          prompt: 'Solve <span class="math">4(x<sup>2</sup> - 2) = -200</span> in simplest radical form (include ± and i).',
          type: 'complex_sqrt', ansX2: -48,
          hint: 'Divide by 4 → x² - 2 = -50 → x² = -48. Biggest square in 48 is 16 (16 · 3).',
          explain: 'x² = -48 → x = ±4i√3.'
        },
        {
          id: 'p2_7', tag: 'Completing the Square',
          prompt: 'Solve <span class="math">x<sup>2</sup> + 10x + 7 = 22</span> by Completing the Square.',
          type: 'cts_5row', b: 10, cMove: 15, ansHalf: 5, ansMagic: 25, ansNewC: 40,
          ansChoices: ['-5 ± 2√10', '-5 ± √40', '-15 and 5', '-5 ± 4√10'], ansChoice: '-5 ± 2√10',
          hint: 'x² + 10x = 15. Half of 10 is 5; 5² = 25. Add 25 to BOTH sides → 40. √40 = 2√10.',
          explain: '(x + 5)² = 40 → x = -5 ± 2√10.'
        },
        {
          id: 'p2_8', tag: 'Completing the Square',
          prompt: 'Solve <span class="math">x<sup>2</sup> - 12x + 15 = 35</span> by Completing the Square.',
          type: 'cts_5row', b: -12, cMove: 20, ansHalf: -6, ansMagic: 36, ansNewC: 56,
          ansChoices: ['6 ± 2√14', '6 ± √56', '-6 ± 2√14', '6 ± 4√14'], ansChoice: '6 ± 2√14',
          hint: 'x² - 12x = 20. Half of -12 is -6; (-6)² = 36. Add 36 to BOTH sides → 56. √56 = 2√14.',
          explain: '(x - 6)² = 56 → x = 6 ± 2√14.'
        },
        {
          id: 'p2_9', tag: 'Make It Equal 0 & Check b² - 4ac',
          prompt: 'Rewrite <span class="math">4x<sup>2</sup> - 4x + 5 = -2</span> in standard form equal to 0 (with <span class="math">a &gt; 0</span>), find the discriminant <span class="math">D = b<sup>2</sup> - 4ac</span>, and select the number and type of solutions.',
          type: 'disc_step', ansA: 4, ansB: -4, ansC: 7, ansD: -96, ansSol: '2 complex solutions',
          hint: 'Add 2 to both sides: 4x² - 4x + 7 = 0. Use ( ): (-4)² - 4(4)(7) = 16 - 112.',
          explain: '4x² - 4x + 7 = 0 → D = -96 (negative) → 2 complex solutions.'
        },
        {
          id: 'p2_10', tag: 'Quadratic Formula & Rounding',
          prompt: '<strong>Part A:</strong> Solve <span class="math">2x<sup>2</sup> - 8x + 3 = 0</span> using the Quadratic Formula (exact simplest form).<br><strong>Part B:</strong> Solve <span class="math">2x<sup>2</sup> - 5x - 4 = 0</span> and round both roots to the nearest hundredth (0.01).',
          type: 'multi_input',
          fields: [
            { key: 'd1', label: 'b² - 4ac for 2x²-8x+3=0', placeholder: 'D', ans: 40 },
            { key: 'simp', label: 'Simplified answer', kind: 'select', options: ['', '(4 ± √10)/2', '(8 ± √10)/4', '(4 ± 2√10)/2', '(2 ± √10)/2'], ans: '(4 ± √10)/2' },
            { key: 'r1', label: 'Smaller root (0.01) for 2x²-5x-4=0', placeholder: '-0.64', ans: (5 - Math.sqrt(57)) / 4, tol: 0.02 },
            { key: 'r2', label: 'Larger root (0.01) for 2x²-5x-4=0', placeholder: '3.14', ans: (5 + Math.sqrt(57)) / 4, tol: 0.02 }
          ],
          hint: 'For 2x²-8x+3=0: (8 ± 2√10)/4 → divide 8, 2, and 4 by 2. For 2x²-5x-4=0: (5 ± √57)/4.',
          explain: '2x²-8x+3=0 → (4 ± √10)/2. 2x²-5x-4=0 → -0.64 and 3.14.'
        }
      ],
      quiz: [
        {
          id: 'q2_1', multi: false, kind: 'mc',
          prompt: 'Solve the equation below by factoring: <span class="math">6x<sup>2</sup> + 7x - 20 = 0</span>',
          options: [
            { id: 'A', html: frac('-5', '2') + ' and ' + frac('4', '3') },
            { id: 'B', html: frac('-4', '3') + ' and ' + frac('5', '2') },
            { id: 'C', html: '-8 and 15' },
            { id: 'D', html: '-15 and 8' },
            { id: 'E', html: 'None of these' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! (2x + 5)(3x - 4) = 0 gives x = -5/2 and x = 4/3.',
            B: 'You forgot to flip the signs when solving 2x + 5 = 0 and 3x - 4 = 0.',
            C: '-8 and 15 are the X-puzzle numbers that multiply to a·c = -120 and add to 7—you still need to finish factoring with a = 6 and solve!',
            D: '15 and -8 are the X-puzzle numbers with flipped signs, not the solutions for x.',
            E: 'The correct roots (-5/2 and 4/3) are in choice A.'
          },
          explain: 'a·c = -120, b = 7 → 15 and -8. Factoring gives (2x + 5)(3x - 4) = 0, so x = -5/2 and x = 4/3.'
        },
        {
          id: 'q2_2', multi: false, kind: 'mc',
          prompt: 'Solve by factoring: <span class="math">4x<sup>2</sup> + 5x - 6 = 0</span>',
          options: [
            { id: 'A', html: frac('-3', '4') + ' and 2' },
            { id: 'B', html: frac('3', '4') + ' and -2' },
            { id: 'C', html: '-3 and 8' },
            { id: 'D', html: frac('-2', '3') + ' and 4' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'Sign error when setting factors to zero: 4x - 3 = 0 gives +3/4, and x + 2 = 0 gives -2.',
            B: 'Correct! (4x - 3)(x + 2) = 0 yields x = 3/4 and x = -2.',
            C: '-3 and 8 are only the X-puzzle split numbers (a·c = -24, b = 5); finish the 2×2 box and set factors equal to 0.',
            D: 'You swapped numerators/denominators and flipped signs when solving 4x - 3 = 0.'
          },
          explain: '(4x - 3)(x + 2) = 0 → x = 3/4 and x = -2.'
        },
        {
          id: 'q2_3', multi: false, kind: 'mc',
          prompt: 'Write the fully factored version of <span class="math">6x<sup>3</sup> + 15x<sup>2</sup> - 9x</span>.',
          options: [
            { id: 'A', html: '<span class="math">3x(2x<sup>2</sup> + 5x - 3)</span>' },
            { id: 'B', html: '<span class="math">3x(2x - 1)(x + 3)</span>' },
            { id: 'C', html: '<span class="math">3(2x - 1)(x + 3)</span>' },
            { id: 'D', html: '<span class="math">3x(2x + 1)(x - 3)</span>' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'You pulled out the GCF 3x, which is great, but you stopped early—2x² + 5x - 3 still factors into (2x - 1)(x + 3)!',
            B: 'Correct! GCF = 3x, and 2x² + 5x - 3 = (2x - 1)(x + 3).',
            C: 'You dropped the x from the GCF! Every term had an x, so the GCF must be 3x, not 3.',
            D: 'Sign swap in the binomials: (2x + 1)(x - 3) gives -5x in the middle instead of +5x.'
          },
          explain: 'Every term shares 3x, so pull 3x out first: 3x(2x² + 5x - 3) = 3x(2x - 1)(x + 3).'
        },
        {
          id: 'q2_4', multi: false, kind: 'mc',
          prompt: 'Write the fully factored version of <span class="math">15x<sup>3</sup> - 5x<sup>2</sup> - 50x</span>.',
          options: [
            { id: 'A', html: '<span class="math">5x(x - 2)(3x + 5)</span>' },
            { id: 'B', html: '<span class="math">5x(x + 2)(3x - 5)</span>' },
            { id: 'C', html: '<span class="math">5(x - 2)(3x + 5)</span>' },
            { id: 'D', html: '<span class="math">5x(3x<sup>2</sup> - x - 10)</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! 5x(3x² - x - 10) = 5x(x - 2)(3x + 5).',
            B: 'Sign error on the middle term: (x + 2)(3x - 5) expands to 3x² + x - 10 instead of 3x² - x - 10.',
            C: 'Missing x in the GCF! Because the original polynomial has x³ and x, the GCF is 5x.',
            D: 'Not completely factored—3x² - x - 10 still factors into (x - 2)(3x + 5).'
          },
          explain: 'Pull out 5x: 5x(3x² - x - 10) = 5x(x - 2)(3x + 5).'
        },
        {
          id: 'q2_5', multi: false, kind: 'mc',
          prompt: 'Solve <span class="math">2(x<sup>2</sup> + 7) = -58</span> in simplest radical form.',
          options: [
            { id: 'A', html: '<span class="math">&plusmn;36i</span>' },
            { id: 'B', html: '<span class="math">&plusmn;6i</span>' },
            { id: 'C', html: '<span class="math">6i</span>' },
            { id: 'D', html: '<span class="math">&plusmn;6</span>' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'You forgot to actually take the square root of 36 after solving x² = -36.',
            B: 'Correct! x² + 7 = -29 → x² = -36 → x = ±6i.',
            C: 'Don’t forget ± when taking the square root of both sides of x² = -36!',
            D: 'You dropped the imaginary unit i—the square root of a negative number (-36) requires i.'
          },
          explain: 'x² + 7 = -29 → x² = -36 → x = ±6i.'
        },
        {
          id: 'q2_6', multi: false, kind: 'mc',
          prompt: 'Solve <span class="math">4(x<sup>2</sup> + 3) = -116</span> in simplest radical form.',
          options: [
            { id: 'A', html: '<span class="math">&plusmn;2i' + rad(8) + '</span>' },
            { id: 'B', html: '<span class="math">&plusmn;' + rad(32) + 'i</span>' },
            { id: 'C', html: '<span class="math">&plusmn;4i' + rad(2) + '</span>' },
            { id: 'D', html: '<span class="math">&plusmn;16i' + rad(2) + '</span>' }
          ],
          ans: ['C'],
          optionFeedback: {
            A: 'Not in simplest radical form: √8 still contains the perfect square 4 (√8 = 2√2).',
            B: 'Not simplified: factor 32 = 16 · 2 and pull out √16 = 4.',
            C: 'Correct! x² + 3 = -29 → x² = -32 → x = ±√(-16·2) = ±4i√2.',
            D: 'You pulled 16 out without taking its square root (√16 = 4, not 16).'
          },
          explain: 'x² + 3 = -29 → x² = -32 → x = ±√(-16·2) = ±4i√2.'
        },
        {
          id: 'q2_7', multi: false, kind: 'mc',
          prompt: 'Solve by completing the square: <span class="math">x<sup>2</sup> + 16x + 12 = 44</span>',
          options: [
            { id: 'A', html: '<span class="math">-8 &plusmn; 4' + rad(6) + '</span>' },
            { id: 'B', html: '<span class="math">-8 &plusmn; 2' + rad(6) + '</span>' },
            { id: 'C', html: '-12 and -4' },
            { id: 'D', html: '<span class="math">-8 &plusmn; 4' + rad(2) + '</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! (x + 8)² = 32 + 64 = 96 → x = -8 ± √(16·6) = -8 ± 4√6.',
            B: 'Radical simplification error: √96 = √(16·6) = 4√6, not 2√6.',
            C: 'Remember to add (16/2)² = 64 to both sides: 32 + 64 = 96, not 16. Solving (x + 8)² = 16 gives -12 and -4.',
            D: 'You solved x² + 16x + 44 = 12 or used √32 = 4√2 without adding 64 to the right side!'
          },
          explain: 'x² + 16x = 32 → add 64 to both sides → (x + 8)² = 96 → x = -8 ± √(16·6) = -8 ± 4√6.'
        },
        {
          id: 'q2_8', multi: false, kind: 'mc',
          prompt: 'Calculate the discriminant of <span class="math">2x<sup>2</sup> - 6x + 1 = -7</span> and state the number and type of solutions.',
          options: [
            { id: 'A', html: '28; 2 real solutions' },
            { id: 'B', html: '-28; 2 complex solutions' },
            { id: 'C', html: '-28; 1 complex solution' },
            { id: 'D', html: '84; 2 real solutions' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'Sign error: you used c = +1 (forgot to move -7) giving 36 - 8 = 28, or dropped the negative sign on -28.',
            B: 'Correct! Set = 0: 2x² - 6x + 8 = 0 → D = (-6)² - 4(2)(8) = 36 - 64 = -28 → 2 complex solutions.',
            C: 'Complex solutions always come in conjugate pairs (±), so D < 0 always gives 2 complex solutions, never 1.',
            D: 'You moved -7 wrong or used +4ac instead of -4ac, getting 36 + 48 or similar.'
          },
          explain: 'Set = 0 first: 2x² - 6x + 8 = 0. D = (-6)² - 4(2)(8) = 36 - 64 = -28 → 2 complex solutions.'
        },
        {
          id: 'q2_9', multi: false, kind: 'mc',
          prompt: 'Calculate the discriminant of <span class="math">9x<sup>2</sup> - 12x + 4 = 0</span> and state the number and type of solutions.',
          options: [
            { id: 'A', html: '0; 1 real solution' },
            { id: 'B', html: '0; 2 real solutions' },
            { id: 'C', html: '288; 2 real solutions' },
            { id: 'D', html: '-288; 2 complex solutions' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! D = (-12)² - 4(9)(4) = 144 - 144 = 0, which gives 1 repeated real solution.',
            B: 'When D = 0, ±√0 = ±0 adds and subtracts the same zero, leaving only 1 real solution (not 2).',
            C: 'You added +4ac (144 + 144 = 288) instead of subtracting -4ac.',
            D: 'You forgot parentheses around -12: (-12)² = +144, not -144!'
          },
          explain: 'D = (-12)² - 4(9)(4) = 144 - 144 = 0 → 1 real solution (double root).'
        },
        {
          id: 'q2_10', multi: false, kind: 'mc',
          prompt: 'Solve <span class="math">3x<sup>2</sup> - 12x + 7 = 0</span> using the Quadratic Formula in simplest radical form.',
          options: [
            { id: 'A', html: frac('6 &plusmn; ' + rad(15), '3') },
            { id: 'B', html: frac('6 &plusmn; 2' + rad(15), '3') },
            { id: 'C', html: frac('-6 &plusmn; ' + rad(15), '3') },
            { id: 'D', html: frac('12 &plusmn; ' + rad(60), '6') }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! (12 ± 2√15) / 6 simplifies by dividing all three outside numbers by 2 → (6 ± √15) / 3.',
            B: 'Triangle Rule error: you divided 12 and 6 by 2, but forgot to also divide the 2 in front of 2√15 by 2!',
            C: 'Sign error on -b: since b = -12, -b = +12, not -12.',
            D: 'Not in simplest radical form: √60 = 2√15, and then divide 12, 2, and 6 by 2.'
          },
          explain: 'D = 144 - 84 = 60, √60 = 2√15. x = (12 ± 2√15) / 6 = (6 ± √15)/3.'
        }
      ]
    },
    {
      id: 'sec3',
      title: '03 · Graphing & Shading',
      subtitle: 'Build 5-point tables, test (0, 0), and check shading.',
      concepts: [
        { id: 'c3_graph', label: '1. 5-Point Tables', manipId: 'm3_graph', qIds: ['p3_1', 'p3_2', 'p3_3', 'p3_4'] },
        { id: 'c3_ineq', label: '2. Shading Inequalities', manipId: 'm3_ineq', qIds: ['p3_5', 'p3_6'] },
        { id: 'c3_errors', label: '3. Spot Mistakes', manipId: 'm3_errors', qIds: ['p3_7', 'p3_8', 'p3_9', 'p3_10'] }
      ],
      practice: [
        {
          id: 'p3_1', tag: '5-Point Table & Graph (Vertex Form)',
          prompt: 'Fill the 5-point table (place the VERTEX in the center) and plot 5 points for <span class="math">f(x) = -(x - 1)<sup>2</sup> + 4</span>.',
          type: 'graph_eq', a: -1, b: 2, c: 3, h: 1, k: 4, pts: [[-1,0],[0,3],[1,4],[2,3],[3,0]],
          hint: 'Place vertex (1, 4) in the center. Symmetric x-values: -1, 0, 1, 2, 3.',
          explain: 'Center vertex = (1, 4). Mirror points: (-1, 0), (0, 3), (1, 4), (2, 3), (3, 0).'
        },
        {
          id: 'p3_2', tag: '5-Point Table & Graph (Vertex Form)',
          prompt: 'Fill the 5-point table (place the VERTEX in the center) and plot 5 points for <span class="math">f(x) = 2(x + 1)<sup>2</sup> - 5</span>.',
          type: 'graph_eq', a: 2, b: 4, c: -3, h: -1, k: -5, pts: [[-3,3],[-2,-3],[-1,-5],[0,-3],[1,3]],
          hint: 'Place vertex (-1, -5) in the center. Symmetric x-values: -3, -2, -1, 0, 1.',
          explain: 'Center vertex = (-1, -5); points (-3, 3), (-2, -3), (-1, -5), (0, -3), (1, 3).'
        },
        {
          id: 'p3_3', tag: '5-Point Table & Graph (Standard Form)',
          prompt: 'Find the vertex, fill the 5-point table, and plot 5 points for <span class="math">f(x) = x<sup>2</sup> + 6x + 5</span>.',
          type: 'graph_eq', a: 1, b: 6, c: 5, h: -3, k: -4, pts: [[-5,0],[-4,-3],[-3,-4],[-2,-3],[-1,0]],
          hint: 'x = -6/(2·1) = -3, y = 9 - 18 + 5 = -4. Put (-3, -4) in the center of the table.',
          explain: 'Vertex (-3, -4); points (-5, 0), (-4, -3), (-3, -4), (-2, -3), (-1, 0).'
        },
        {
          id: 'p3_4', tag: '5-Point Table & Graph (Standard Form)',
          prompt: 'Find the vertex, fill the 5-point table, and plot 5 points for <span class="math">f(x) = -x<sup>2</sup> + 2x + 4</span>.',
          type: 'graph_eq', a: -1, b: 2, c: 4, h: 1, k: 5, pts: [[-1,1],[0,4],[1,5],[2,4],[3,1]],
          hint: 'x = -2 / (2 · -1) = 1, then y = -(1)² + 2(1) + 4 = 5. Put (1, 5) in the center of the table!',
          explain: 'Vertex (1, 5); points (-1, 1), (0, 4), (1, 5), (2, 4), (3, 1).'
        },
        {
          id: 'p3_5', tag: 'Graphing a Quadratic Inequality',
          prompt: 'Graph <span class="math">y &le; -x<sup>2</sup> + 4x - 1</span>: table, plot 5 points, SOLID/DASHED, test (0, 0), and shade.',
          type: 'graph_ineq', a: -1, b: 4, c: -1, h: 2, k: 3, pts: [[0,-1],[1,2],[2,3],[3,2],[4,-1]],
          ansLine: 'SOLID', ansTest: 'FALSE', ansShade: 'Inside',
          hint: 'Vertex (2, 3). ≤ is SOLID. Test (0, 0): 0 ≤ -1 is FALSE → shade Inside.',
          explain: 'Points (0,-1),(1,2),(2,3),(3,2),(4,-1); SOLID line; (0,0) gives 0 ≤ -1 (FALSE) → shade Inside.'
        },
        {
          id: 'p3_6', tag: 'Graphing a Quadratic Inequality',
          prompt: 'Graph <span class="math">y &gt; x<sup>2</sup> + 4x + 1</span>: table, plot 5 points, SOLID/DASHED, test (0, 0), and shade.',
          type: 'graph_ineq', a: 1, b: 4, c: 1, h: -2, k: -3, pts: [[-4,1],[-3,-2],[-2,-3],[-1,-2],[0,1]],
          ansLine: 'DASHED', ansTest: 'FALSE', ansShade: 'Inside',
          hint: 'Vertex (-2, -3). > is DASHED. Test (0, 0): 0 > 1 is FALSE → shade Inside.',
          explain: 'Points (-4,1),(-3,-2),(-2,-3),(-1,-2),(0,1); DASHED line; 0 > 1 is FALSE → shade Inside.'
        },
        {
          id: 'p3_7', tag: 'Spot the Mistake: Uncentered Table',
          prompt: 'A student graphed <span class="math">y = x<sup>2</sup> - 6x + 5</span> with x = -2, -1, 0, 1, 2 and missed the vertex. Which 5 x-values should they use?',
          type: 'multi_input',
          fields: [
            { key: 'x1', label: '1st x', placeholder: 'x', ans: 1 },
            { key: 'x2', label: '2nd x', placeholder: 'x', ans: 2 },
            { key: 'x3', label: 'Vertex (center) x', placeholder: 'x', ans: 3 },
            { key: 'x4', label: '4th x', placeholder: 'x', ans: 4 },
            { key: 'x5', label: '5th x', placeholder: 'x', ans: 5 }
          ],
          hint: 'Vertex x = -(-6)/(2·1) = 3. Place 3 in the center.',
          explain: 'The vertex is at x = 3, so a centered 5-point table uses x = 1, 2, 3, 4, 5.'
        },
        {
          id: 'p3_8', tag: 'Spot the Mistake: Missing Shading',
          prompt: 'A student drew the dashed curve for <span class="math">y &gt; x<sup>2</sup> - 2x - 5</span> and stopped. Test (0, 0) and pick where to shade.',
          type: 'multi_input',
          fields: [
            { key: 'rhs', label: 'Substitute (0, 0): 0 > ___', placeholder: 'val', ans: -5 },
            { key: 'tf', label: 'True or False?', kind: 'select', options: ['', 'TRUE', 'FALSE'], ans: 'TRUE' },
            { key: 'shade', label: 'Where to shade', kind: 'select', options: ['', 'Inside', 'Outside'], ans: 'Inside' }
          ],
          hint: '0 > -5 is TRUE, and (0, 0) is inside the curve.',
          explain: '0 > -5 is TRUE. Because (0, 0) is inside the curve, shade Inside.'
        },
        {
          id: 'p3_9', tag: 'Solid vs. Dashed Drill',
          prompt: 'Match each symbol to SOLID or DASHED.',
          type: 'multi_input',
          fields: [
            { key: 's1', label: '< (less than)', kind: 'select', options: ['', 'SOLID', 'DASHED'], ans: 'DASHED' },
            { key: 's2', label: '≥ (greater or equal)', kind: 'select', options: ['', 'SOLID', 'DASHED'], ans: 'SOLID' },
            { key: 's3', label: '> (greater than)', kind: 'select', options: ['', 'SOLID', 'DASHED'], ans: 'DASHED' },
            { key: 's4', label: '≤ (less or equal)', kind: 'select', options: ['', 'SOLID', 'DASHED'], ans: 'SOLID' }
          ],
          hint: 'Equal bar underneath = SOLID. No bar = DASHED.',
          explain: '< and > are DASHED; ≤ and ≥ are SOLID.'
        },
        {
          id: 'p3_10', tag: 'Read the Graph',
          prompt: 'Enter the vertex and opening direction of the graph below.',
          svgPreview: { kind: 'parabola', a: -2, b: -4, c: 4, range: 6, points: [{x:-1,y:6},{x:-2,y:4},{x:0,y:4}] },
          type: 'multi_input',
          fields: [
            { key: 'h', label: 'Vertex x (h)', placeholder: 'h', ans: -1 },
            { key: 'k', label: 'Vertex y (k)', placeholder: 'k', ans: 6 },
            { key: 'open', label: 'Opens', kind: 'select', options: ['', 'upward', 'downward'], ans: 'downward' }
          ],
          hint: 'Find the very top turning point of the curve on the grid.',
          explain: 'The peak (vertex) is at (-1, 6), and the arms point downward.'
        }
      ],
      quiz: [
        {
          id: 'q3_1', multi: false, kind: 'mc',
          prompt: 'When building a vertex-centered 5-point table for <span class="math">f(x) = 2x<sup>2</sup> - 8x + 5</span>, which 5 x-values should you use?',
          options: [
            { id: 'A', html: '-2, -1, 0, 1, 2' },
            { id: 'B', html: '0, 1, 2, 3, 4' },
            { id: 'C', html: '-4, -3, -2, -1, 0' },
            { id: 'D', html: '2, 3, 4, 5, 6' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'Using -2 to 2 misses the vertex at x = 2 on the right edge—always compute x = -b/(2a) first and put it in the center!',
            B: 'Correct! Vertex x = -(-8)/(2·2) = 2, so centering 2 gives 0, 1, 2, 3, 4.',
            C: 'Sign error on vertex x: x = -(-8)/(2·2) = +2, not -2.',
            D: 'That puts the vertex at the top of the table instead of the center, showing only the right half of the U-shape.'
          },
          explain: 'Vertex x = -(-8)/(2·2) = 2. Center 2 in the middle of the table to get 0, 1, 2, 3, 4.'
        },
        {
          id: 'q3_2', multi: false, kind: 'mc', graphOptions: true,
          prompt: 'Which is the graph of <span class="math">f(x) = x<sup>2</sup> - 4x + 3</span>?',
          options: [
            { id: 'A', svg: { kind: 'parabola', a: 1, b: -4, c: 3, range: 5 } },
            { id: 'B', svg: { kind: 'parabola', a: 1, b: 4, c: 3, range: 5 } },
            { id: 'C', svg: { kind: 'parabola', a: -1, b: 4, c: -3, range: 5 } },
            { id: 'D', svg: { kind: 'parabola', a: 1, b: -4, c: 5, range: 5 } }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Vertex (2, -1), opens upward (a = 1 > 0), and crosses the y-axis at (0, 3).',
            B: 'Sign error on the vertex x-coordinate: x = -(-4)/2 = +2 (right), not -2 (left).',
            C: 'This parabola opens downward (a < 0), whereas a = +1 opens upward.',
            D: 'Check the y-value at x = 2: 2² - 4(2) + 3 = -1, not +1 (and y-intercept is 3, not 5).'
          },
          explain: 'Vertex x = 4/2 = 2, y = 4 - 8 + 3 = -1, opens upward, y-intercept (0, 3).'
        },
        {
          id: 'q3_3', multi: false, kind: 'mc', graphOptions: true,
          prompt: 'Which is the graph of <span class="math">f(x) = -2(x + 1)<sup>2</sup> + 5</span>?',
          options: [
            { id: 'A', svg: { kind: 'parabola', a: -2, b: 4, c: 3, range: 6 } },
            { id: 'B', svg: { kind: 'parabola', a: -2, b: -4, c: 3, range: 6 } },
            { id: 'C', svg: { kind: 'parabola', a: 2, b: 4, c: -3, range: 6 } },
            { id: 'D', svg: { kind: 'parabola', a: -2, b: -4, c: -7, range: 6 } }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'Remember to flip the sign inside (x + 1): h = -1 (left 1), not +1 (right 1).',
            B: 'Correct! Vertex is (-1, 5) and a = -2 < 0 opens downward.',
            C: 'This graph opens upward (a > 0), whereas a = -2 opens downward.',
            D: 'Do NOT flip the sign on k: +5 means up 5 (vertex y = +5), not -5.'
          },
          explain: 'Vertex is (-1, 5) and a = -2 < 0 so it opens downward.'
        },
        {
          id: 'q3_4', multi: false, kind: 'mc', graphOptions: true,
          prompt: 'Which graph represents the inequality <span class="math">y &lt; x<sup>2</sup> - 4x + 3</span>?',
          options: [
            { id: 'A', svg: { kind: 'parabola', a: 1, b: -4, c: 3, range: 5, dashed: false, shade: 'outside' } },
            { id: 'B', svg: { kind: 'parabola', a: 1, b: -4, c: 3, range: 5, dashed: true, shade: 'inside' } },
            { id: 'C', svg: { kind: 'parabola', a: 1, b: -4, c: 3, range: 5, dashed: true, shade: 'outside' } },
            { id: 'D', svg: { kind: 'parabola', a: 1, b: 4, c: 3, range: 5, dashed: true, shade: 'outside' } }
          ],
          ans: ['C'],
          optionFeedback: {
            A: 'Strict < has no equal bar underneath, so the boundary must be DASHED, not solid.',
            B: 'Test (0, 0): 0 < 0 - 0 + 3 → 0 < 3 is TRUE, so shade the side WITH (0, 0) (Outside), not Inside.',
            C: 'Correct! Vertex (2, -1), dashed boundary (<), and (0, 0) gives 0 < 3 (TRUE) → shade Outside.',
            D: 'Wrong vertex! x = -(-4)/2 = +2, not -2.'
          },
          explain: 'Vertex (2, -1), strict < gives DASHED curve, and test (0, 0): 0 < 3 is TRUE → shade Outside.'
        },
        {
          id: 'q3_5', multi: false, kind: 'mc', graphOptions: true,
          prompt: 'Which graph represents <span class="math">y &ge; -x<sup>2</sup> + 4x - 1</span>?',
          options: [
            { id: 'A', svg: { kind: 'parabola', a: -1, b: 4, c: -1, range: 5, dashed: false, shade: 'outside' } },
            { id: 'B', svg: { kind: 'parabola', a: -1, b: 4, c: -1, range: 5, dashed: false, shade: 'inside' } },
            { id: 'C', svg: { kind: 'parabola', a: -1, b: 4, c: -1, range: 5, dashed: true, shade: 'outside' } },
            { id: 'D', svg: { kind: 'parabola', a: -1, b: -4, c: -1, range: 5, dashed: false, shade: 'outside' } }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Vertex (2, 3), SOLID boundary (≥), and (0, 0) gives 0 ≥ -1 (TRUE) → shade Outside where (0, 0) sits.',
            B: 'Test (0, 0): 0 ≥ -1 is TRUE, and for this downward parabola (0, 0) is OUTSIDE, so shade Outside.',
            C: 'Because ≥ includes the equal bar, the curve must be SOLID, not dashed.',
            D: 'Wrong vertex x-coordinate: x = -4/(2·-1) = +2, not -2.'
          },
          explain: 'Vertex (2, 3), ≥ means SOLID curve, and test (0, 0): 0 ≥ -1 is TRUE → shade Outside.'
        },
        {
          id: 'q3_6', multi: false, kind: 'mc',
          prompt: 'For <span class="math">y &lt; 2x<sup>2</sup> - 4x + 1</span>, describe the boundary line and shading after testing (0, 0).',
          options: [
            { id: 'A', html: 'Dashed boundary; shade Outside (contains (0, 0))' },
            { id: 'B', html: 'Dashed boundary; shade Inside' },
            { id: 'C', html: 'Solid boundary; shade Outside' },
            { id: 'D', html: 'Solid boundary; shade Inside' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! < is dashed, and 0 < 1 is TRUE so shade the Outside region containing (0, 0).',
            B: 'Test (0, 0): 0 < 1 is TRUE, and (0, 0) is outside the parabola (since the y-intercept is +1 and it opens up), so shade Outside.',
            C: 'Strict < does not include the boundary, so use a DASHED line.',
            D: 'Both the boundary type (should be dashed for <) and shading side (should contain (0,0) since 0 < 1 is TRUE) are off.'
          },
          explain: 'Strict < is DASHED. Vertex is (1, -1) and (0, 0) lies outside the parabola. Test (0, 0): 0 < 1 is TRUE → shade Outside.'
        },
        {
          id: 'q3_7', multi: false, kind: 'mc',
          prompt: 'A parabola has vertex <span class="math">(3, -2)</span> and passes through <span class="math">(1, 6)</span>. By symmetry, what other point MUST be on the parabola?',
          options: [
            { id: 'A', html: '(5, 6)' },
            { id: 'B', html: '(4, 6)' },
            { id: 'C', html: '(-1, 6)' },
            { id: 'D', html: '(5, -6)' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! x = 1 is 2 units left of axis x = 3, so 2 units right is x = 5 with the same y = 6.',
            B: 'Only 1 unit right of x = 3! Match the exact distance |3 - 1| = 2 units to get 3 + 2 = 5.',
            C: 'You reflected across the y-axis (x = 0) instead of reflecting across the axis of symmetry x = 3.',
            D: 'Symmetric points across a vertical axis keep the SAME y-coordinate (+6), never negating y.'
          },
          explain: 'x = 1 is 2 units left of x = 3, so 2 units right is x = 5 with the same y = 6 → (5, 6).'
        },
        {
          id: 'q3_8', multi: true, kind: 'mc', graphOptions: true,
          prompt: 'Which graph(s) below correspond to a quadratic with a <strong>negative discriminant (D &lt; 0)</strong>? Select all that apply.',
          options: [
            { id: 'A', svg: { kind: 'parabola', a: 1, b: 0, c: 2, range: 5 } },
            { id: 'B', svg: { kind: 'parabola', a: -1, b: 2, c: 2, range: 5 } },
            { id: 'C', svg: { kind: 'parabola', a: -1, b: -2, c: -3, range: 5 } },
            { id: 'D', svg: { kind: 'parabola', a: 1, b: -4, c: 4, range: 5 } }
          ],
          ans: ['A', 'C'],
          optionFeedback: {
            A: 'Correct! This upward parabola stays above the x-axis with 0 x-intercepts, which happens whenever D < 0.',
            B: 'Graph B crosses the x-axis twice (2 real solutions), which means D > 0, not D < 0.',
            C: 'Correct! This downward parabola stays below the x-axis with 0 x-intercepts, meaning 2 complex solutions (D < 0).',
            D: 'Graph D touches the x-axis at 1 point (vertex on the x-axis), which means D = 0, not D < 0.'
          },
          explain: 'D < 0 means 2 complex solutions and NO x-intercepts. Graphs A and C never touch or cross the x-axis.'
        },
        {
          id: 'q3_9', multi: false, kind: 'mc',
          prompt: 'Which inequality has a <strong>SOLID</strong> boundary and includes <span class="math">(0, 0)</span> in its shaded region?',
          options: [
            { id: 'A', html: '<span class="math">y &lt; x<sup>2</sup> + 2x + 3</span>' },
            { id: 'B', html: '<span class="math">y &le; x<sup>2</sup> - 2x + 3</span>' },
            { id: 'C', html: '<span class="math">y &ge; x<sup>2</sup> + 4x + 5</span>' },
            { id: 'D', html: '<span class="math">y &gt; -x<sup>2</sup> + 2x + 1</span>' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'Strict < produces a DASHED boundary, not a solid boundary.',
            B: 'Correct! ≤ is SOLID, and substituting (0, 0) gives 0 ≤ 3 which is TRUE.',
            C: 'Although ≥ is solid, substituting (0, 0) gives 0 ≥ 5 which is FALSE, so (0, 0) is NOT shaded.',
            D: 'Strict > is DASHED, and 0 > 1 is FALSE.'
          },
          explain: 'A and D are dashed. For C, 0 ≥ 5 is FALSE. For B, ≤ is SOLID and 0 ≤ 3 is TRUE.'
        },
        {
          id: 'q3_10', multi: false, kind: 'mc',
          prompt: 'For <span class="math">f(x) = -x<sup>2</sup> + 6x - 7</span>, what is the VERTEX (center point) of the 5-point table?',
          options: [
            { id: 'A', html: '(-3, -34)' },
            { id: 'B', html: '(3, 2)' },
            { id: 'C', html: '(3, 20)' },
            { id: 'D', html: '(0, -7)' }
          ],
          ans: ['B'],
          optionFeedback: {
            A: 'Sign error on x = -b/(2a): -6/(2·-1) = +3, not -3 (negatives cancel!).',
            B: 'Correct! x = -6/-2 = 3, and y = -(3)² + 6(3) - 7 = -9 + 18 - 7 = 2.',
            C: 'Order of operations error on -x²: -(3)² = -9, NOT (-3)² = +9! Doing +9 + 18 - 7 gives 20 instead of 2.',
            D: '(0, -7) is the y-intercept, not the vertex.'
          },
          explain: 'x = -6 / (2·-1) = 3. y = -(3)² + 6(3) - 7 = 2 → Vertex (3, 2).'
        }
      ]
    }
  ],

  // Brand-new 15-question Diagnostic Test (zero overlap with Mod 3 PDF or Test A/B)
  diagnostic: [
    {
      num: 1, section: 'sec1', multi: true, kind: 'mc',
      prompt: 'Which equation(s) below represent a parabola that has a <strong>maximum AND 0 real solutions</strong>? Select all that apply.',
      options: [
        { id: 'A', html: '<span class="math">y = -2(x - 1)<sup>2</sup> - 4</span>' },
        { id: 'B', html: '<span class="math">y = 3(x + 2)<sup>2</sup> + 5</span>' },
        { id: 'C', html: '<span class="math">y = -(x + 4)<sup>2</sup> + 6</span>' },
        { id: 'D', html: '<span class="math">y = -0.5(x + 3)<sup>2</sup> - 1</span>' }
      ],
      ans: ['A', 'D'],
      optionFeedback: {
        A: 'Correct! a = -2 < 0 gives a maximum, and vertex (1, -4) sits below the x-axis opening down, so 0 x-intercepts.',
        B: 'a = 3 > 0 opens upward, giving a MINIMUM instead of a maximum.',
        C: 'a = -1 gives a maximum, but vertex y = +6 > 0 sits above the x-axis and opens down, crossing the x-axis 2 times.',
        D: 'Correct! a = -0.5 < 0 gives a maximum and vertex y = -1 < 0 keeps the curve below the x-axis (0 real solutions).'
      },
      explain: 'A maximum requires a < 0; opening downward with 0 real solutions requires vertex k < 0 (A and D).'
    },
    {
      num: 2, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'Find the average rate of change of <span class="math">f(x) = -x<sup>2</sup> + 5x - 2</span> over <span class="math">[-1, 3]</span>.',
      options: [
        { id: 'A', html: '3' },
        { id: 'B', html: '12' },
        { id: 'C', html: '-3' },
        { id: 'D', html: frac('7', '2') }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! f(-1) = -1 - 5 - 2 = -8, f(3) = -9 + 15 - 2 = 4, and (4 - (-8)) / (3 - (-1)) = 12 / 4 = 3.',
        B: '12 is only the numerator Δy = 4 - (-8). Divide by Δx = 3 - (-1) = 4!',
        C: 'Sign error subtracting f(-1): be careful with 4 - (-8) = +12 and 3 - (-1) = +4.',
        D: 'You evaluated -(-1)² as +1 instead of -1 when computing f(-1).'
      },
      explain: 'f(-1) = -8, f(3) = 4. AROC = (4 - (-8)) / (3 - (-1)) = 12 / 4 = 3.'
    },
    {
      num: 3, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'A parabola crosses the x-axis at <span class="math">x = -5</span> and <span class="math">x = 1</span>. What MUST be true?',
      options: [
        { id: 'A', html: 'The axis of symmetry is <span class="math">x = -2</span>.' },
        { id: 'B', html: 'The axis of symmetry is <span class="math">x = 3</span>.' },
        { id: 'C', html: 'The vertex y-coordinate is negative.' },
        { id: 'D', html: 'The y-intercept is -5.' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Average of the two x-intercepts: (-5 + 1) / 2 = -2.',
        B: 'You took half the distance (1 - (-5))/2 = 3 instead of the midpoint (-5 + 1)/2 = -2.',
        C: 'Without knowing whether a > 0 or a < 0, the vertex y-value could be positive or negative.',
        D: 'Because the stretch factor a is unknown, y = a(x+5)(x-1) gives y-intercept -5a, not necessarily -5.'
      },
      explain: 'Midpoint of roots -5 and 1 is (-5 + 1) / 2 = -2.'
    },
    {
      num: 4, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'Rewrite <span class="math">y + 4 = 2(x - 3)<sup>2</sup> - 1</span> in standard form.',
      options: [
        { id: 'A', html: '<span class="math">y = 2x<sup>2</sup> - 12x + 13</span>' },
        { id: 'B', html: '<span class="math">y = 2x<sup>2</sup> - 12x + 21</span>' },
        { id: 'C', html: '<span class="math">y = 2x<sup>2</sup> + 13</span>' },
        { id: 'D', html: '<span class="math">y = 4x<sup>2</sup> - 24x + 31</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! 2(x² - 6x + 9) - 1 - 4 = 2x² - 12x + 18 - 5 = 2x² - 12x + 13.',
        B: 'Sign error isolating y: subtract 4 from 17 (17 - 4 = 13), don’t add 4 (17 + 4 = 21).',
        C: 'You dropped the -12x middle term when expanding (x - 3)².',
        D: 'You multiplied 2 inside (x - 3) before squaring.'
      },
      explain: '2(x² - 6x + 9) - 1 - 4 = 2x² - 12x + 13.'
    },
    {
      num: 5, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'Determine if <span class="math">y = 3x<sup>2</sup> - 18x + 20</span> has a max or min and find its value.',
      options: [
        { id: 'A', html: 'Minimum, 3' },
        { id: 'B', html: 'Minimum, -7' },
        { id: 'C', html: 'Maximum, -7' },
        { id: 'D', html: 'Minimum, 20' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '3 is only the x-coordinate of the vertex; plug x = 3 into y to get the minimum value.',
        B: 'Correct! a = 3 > 0 → Minimum; x = 18/6 = 3; y = 3(9) - 18(3) + 20 = 27 - 54 + 20 = -7.',
        C: 'Value -7 is right, but a = 3 > 0 opens upward so it is a Minimum.',
        D: '20 is the y-intercept at x = 0, not the vertex minimum.'
      },
      explain: 'a = 3 > 0 → Minimum. x = 3, y = 27 - 54 + 20 = -7.'
    },
    {
      num: 6, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'Solve by factoring: <span class="math">8x<sup>2</sup> - 10x - 3 = 0</span>',
      options: [
        { id: 'A', html: frac('-1', '4') + ' and ' + frac('3', '2') },
        { id: 'B', html: frac('1', '4') + ' and ' + frac('-3', '2') },
        { id: 'C', html: '-12 and 2' },
        { id: 'D', html: frac('-1', '2') + ' and ' + frac('3', '4') }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! (4x + 1)(2x - 3) = 0 gives x = -1/4 and x = 3/2.',
        B: 'You forgot to flip signs when solving 4x + 1 = 0 and 2x - 3 = 0.',
        C: '-12 and 2 are the X-puzzle numbers for a·c = -24, b = -10, not the final solutions.',
        D: 'You swapped the denominators 4 and 2.'
      },
      explain: '(4x + 1)(2x - 3) = 0 → x = -1/4 and x = 3/2.'
    },
    {
      num: 7, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'Factor completely: <span class="math">12x<sup>3</sup> - 18x<sup>2</sup> - 30x</span>',
      options: [
        { id: 'A', html: '<span class="math">6x(2x - 5)(x + 1)</span>' },
        { id: 'B', html: '<span class="math">6x(2x + 5)(x - 1)</span>' },
        { id: 'C', html: '<span class="math">6(2x - 5)(x + 1)</span>' },
        { id: 'D', html: '<span class="math">6x(2x<sup>2</sup> - 3x - 5)</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Pull out GCF 6x: 6x(2x² - 3x - 5) = 6x(2x - 5)(x + 1).',
        B: 'Sign swap in the factors: (2x + 5)(x - 1) gives +3x in the middle instead of -3x.',
        C: 'Missing x in the GCF! Every term contains x, so pull out 6x.',
        D: 'Not completely factored—factor 2x² - 3x - 5 into (2x - 5)(x + 1).'
      },
      explain: 'GCF is 6x → 6x(2x² - 3x - 5) = 6x(2x - 5)(x + 1).'
    },
    {
      num: 8, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'Solve in simplest radical form: <span class="math">2(x<sup>2</sup> + 5) = -90</span>',
      options: [
        { id: 'A', html: '<span class="math">&plusmn;5i' + rad(2) + '</span>' },
        { id: 'B', html: '<span class="math">&plusmn;' + rad(50) + 'i</span>' },
        { id: 'C', html: '<span class="math">&plusmn;5' + rad(2) + '</span>' },
        { id: 'D', html: '<span class="math">5i' + rad(2) + '</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! x² + 5 = -45 → x² = -50 → x = ±√(-25·2) = ±5i√2.',
        B: 'Simplify √50 = √(25·2) = 5√2.',
        C: 'You dropped the imaginary unit i when taking the square root of -50.',
        D: 'Include ± when taking the square root of both sides.'
      },
      explain: 'x² = -50 → x = ±5i√2.'
    },
    {
      num: 9, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'Solve by completing the square: <span class="math">x<sup>2</sup> - 8x + 3 = 19</span>',
      options: [
        { id: 'A', html: '<span class="math">4 &plusmn; 4' + rad(2) + '</span>' },
        { id: 'B', html: '<span class="math">-4 &plusmn; 4' + rad(2) + '</span>' },
        { id: 'C', html: '0 and 8' },
        { id: 'D', html: '<span class="math">4 &plusmn; 2' + rad(8) + '</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! x² - 8x = 16 → add 16 to both sides: (x - 4)² = 32 → x = 4 ± 4√2.',
        B: 'Sign error solving x - 4 = ±4√2: add 4 to get +4 ± 4√2, not -4.',
        C: 'You forgot to add (-4)² = 16 to the right side of x² - 8x = 16.',
        D: '√8 is not fully simplified (√8 = 2√2, so 2·2√2 = 4√2).'
      },
      explain: '(x - 4)² = 16 + 16 = 32 → x = 4 ± √32 = 4 ± 4√2.'
    },
    {
      num: 10, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'Find the discriminant of <span class="math">3x<sup>2</sup> - 6x + 2 = -4</span> and state the number and type of solutions.',
      options: [
        { id: 'A', html: '-36; 2 complex solutions' },
        { id: 'B', html: '12; 2 real solutions' },
        { id: 'C', html: '-108; 2 complex solutions' },
        { id: 'D', html: '-36; 1 complex solution' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Set = 0: 3x² - 6x + 6 = 0 → D = (-6)² - 4(3)(6) = 36 - 72 = -36 → 2 complex solutions.',
        B: 'You forgot to move -4 to the left side before computing b² - 4ac.',
        C: 'You forgot parentheses around -6: (-6)² = +36, not -36.',
        D: 'Complex solutions always appear in conjugate pairs, so D < 0 means 2 complex solutions.'
      },
      explain: '3x² - 6x + 6 = 0 → D = 36 - 72 = -36 → 2 complex solutions.'
    },
    {
      num: 11, section: 'sec3', multi: false, kind: 'mc',
      prompt: 'For <span class="math">f(x) = 3x<sup>2</sup> + 12x + 7</span>, which 5 x-values form a vertex-centered 5-point table?',
      options: [
        { id: 'A', html: '-4, -3, -2, -1, 0' },
        { id: 'B', html: '0, 1, 2, 3, 4' },
        { id: 'C', html: '-2, -1, 0, 1, 2' },
        { id: 'D', html: '-2, -1, 0, 1, 3' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Vertex x = -12/(2·3) = -2, so centering -2 gives -4, -3, -2, -1, 0.',
        B: 'Sign error on x = -b/(2a): -12/6 = -2, not +2.',
        C: 'That centers the table at x = 0 instead of the vertex x = -2.',
        D: 'Use evenly spaced consecutive integers centered on -2.'
      },
      explain: 'Vertex x = -12/(2·3) = -2 → centered x-values are -4, -3, -2, -1, 0.'
    },
    {
      num: 12, section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
      prompt: 'Which is the graph of <span class="math">f(x) = (x - 2)<sup>2</sup> - 3</span>?',
      options: [
        { id: 'A', svg: { kind: 'parabola', a: 1, b: -4, c: 1, range: 5 } },
        { id: 'B', svg: { kind: 'parabola', a: 1, b: 4, c: 1, range: 5 } },
        { id: 'C', svg: { kind: 'parabola', a: -1, b: 4, c: -7, range: 5 } },
        { id: 'D', svg: { kind: 'parabola', a: 1, b: -4, c: 7, range: 5 } }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Vertex (2, -3) and opens upward.',
        B: 'Sign error on h: (x - 2) shifts RIGHT to +2, not left to -2.',
        C: 'a = +1 opens upward, not downward.',
        D: 'Vertex y is -3 (down 3), not +3.'
      },
      explain: 'Vertex is (2, -3) and a = 1 > 0 opens upward.'
    },
    {
      num: 13, section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
      prompt: 'Which graph represents <span class="math">y &gt; x<sup>2</sup> - 2x - 3</span>?',
      options: [
        { id: 'A', svg: { kind: 'parabola', a: 1, b: -2, c: -3, range: 5, dashed: true, shade: 'inside' } },
        { id: 'B', svg: { kind: 'parabola', a: 1, b: -2, c: -3, range: 5, dashed: false, shade: 'inside' } },
        { id: 'C', svg: { kind: 'parabola', a: 1, b: -2, c: -3, range: 5, dashed: true, shade: 'outside' } },
        { id: 'D', svg: { kind: 'parabola', a: 1, b: 2, c: -3, range: 5, dashed: true, shade: 'inside' } }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Vertex (1, -4), dashed (>), and test (0, 0): 0 > -3 is TRUE → shade Inside where (0, 0) lies.',
        B: 'Strict > requires a DASHED curve, not solid.',
        C: '0 > -3 is TRUE, and (0, 0) is inside the parabola, so shade Inside.',
        D: 'Wrong vertex x-coordinate: x = -(-2)/2 = +1, not -1.'
      },
      explain: 'Vertex (1, -4), DASHED boundary (>), and (0, 0) gives 0 > -3 (TRUE) → shade Inside.'
    },
    {
      num: 14, section: 'sec3', multi: false, kind: 'mc',
      prompt: 'A parabola has vertex <span class="math">(-1, 5)</span> and passes through <span class="math">(-3, -3)</span>. What symmetric point MUST also be on the parabola?',
      options: [
        { id: 'A', html: '(1, -3)' },
        { id: 'B', html: '(3, -3)' },
        { id: 'C', html: '(1, 3)' },
        { id: 'D', html: '(0, -3)' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! x = -3 is 2 units left of axis x = -1, so 2 units right is x = -1 + 2 = 1 with the same y = -3.',
        B: 'You reflected across the y-axis (x = 0) instead of the axis of symmetry x = -1.',
        C: 'Symmetric points share the SAME y-value (-3), never flipping its sign.',
        D: 'Only 1 unit right of x = -1 instead of 2 units.'
      },
      explain: 'Distance from x = -1 to x = -3 is 2 units, so -1 + 2 = 1 gives (1, -3).'
    },
    {
      num: 15, section: 'sec3', multi: false, kind: 'mc',
      prompt: 'For <span class="math">y &le; -2x<sup>2</sup> + 4x - 3</span>, identify the boundary type and shading after testing <span class="math">(0, 0)</span>.',
      options: [
        { id: 'A', html: 'Solid boundary; shade Inside' },
        { id: 'B', html: 'Solid boundary; shade Outside' },
        { id: 'C', html: 'Dashed boundary; shade Inside' },
        { id: 'D', html: 'Dashed boundary; shade Outside' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! ≤ is SOLID, and test (0, 0): 0 ≤ -3 is FALSE. Because (0, 0) is outside this downward parabola (vertex (1, -1)), shade Inside.',
        B: 'Test (0, 0) carefully: 0 ≤ -3 is FALSE, so shade the opposite region from (0, 0), which is Inside.',
        C: '≤ includes the equal bar underneath, so the boundary must be SOLID.',
        D: 'Both boundary type (SOLID for ≤) and shading (Inside since 0 ≤ -3 is FALSE) are incorrect.'
      },
      explain: '≤ is SOLID; vertex is (1, -1) opening down, so (0, 0) is outside; 0 ≤ -3 is FALSE → shade Inside.'
    }
  ],

  // Practice Test A (Wholesale from attached Mod 3 applet + per-choice error pointers)
  testA: {
    id: 'testA',
    title: 'Practice Test A',
    subtitle: '20 questions · Take when you feel ready.',
    items: [
      {
        num: 1, tier: 'Tier 3', section: 'sec1', multi: true, kind: 'mc',
        prompt: 'Which of the following equations will have a <strong>maximum AND 2 real solutions (x-intercepts)</strong>? Select all that apply.',
        options: [
          { id: 'A', html: '<span class="math">y = -2(x - 4)<sup>2</sup> + 9</span>' },
          { id: 'B', html: '<span class="math">y = 3(x + 2)<sup>2</sup> - 6</span>' },
          { id: 'C', html: '<span class="math">y = -(x + 3)<sup>2</sup> - 5</span>' },
          { id: 'D', html: '<span class="math">y = -4(x - 1)<sup>2</sup> + 7</span>' },
          { id: 'E', html: 'None of these' }
        ],
        ans: ['A', 'D'],
        optionFeedback: {
          A: 'Correct! a = -2 < 0 gives a maximum, and vertex (4, 9) sits above the x-axis opening down, crossing twice.',
          B: 'a = 3 > 0 opens upward, so this parabola has a MINIMUM rather than a maximum.',
          C: 'a = -1 gives a maximum, but vertex (-3, -5) is BELOW the x-axis and opens down, giving 0 real solutions.',
          D: 'Correct! a = -4 < 0 gives a maximum, and vertex y = +7 > 0 gives 2 x-intercepts.',
          E: 'Both A and D satisfy having a maximum and 2 real solutions.'
        },
        explain: 'Maximum requires a < 0 (eliminates B). Opening down crosses the x-axis twice only when the vertex y-value k > 0: A has k = +9 and D has k = +7.'
      },
      {
        num: 2, tier: 'Tier 2', section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Given <span class="math">f(x) = x<sup>2</sup> - 4x + 7</span>, find the average rate of change for the interval <span class="math">[-2, 5]</span>.',
        options: [
          { id: 'A', html: '1' },
          { id: 'B', html: '-1' },
          { id: 'C', html: frac('-7', '3') },
          { id: 'D', html: '7' },
          { id: 'E', html: 'None of these' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'Sign error in slope subtraction: (f(-2) - f(5))/(5 - (-2)) flips the sign to +1 instead of (12 - 19)/7 = -1.',
          B: 'Correct! f(-2) = 19, f(5) = 12, and (12 - 19)/(5 - (-2)) = -7/7 = -1.',
          C: 'Sign error on Δx: 5 - (-2) = +7, not 5 - 2 = 3.',
          D: 'You forgot to divide the change in y by the change in x (7).',
          E: 'The exact answer (-1) is choice B.'
        },
        explain: 'f(-2) = (-2)² - 4(-2) + 7 = 19. f(5) = 25 - 20 + 7 = 12. AROC = (12 - 19) / (5 - (-2)) = -7 / 7 = -1.'
      },
      {
        num: 3, tier: 'Tier 3', section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Solve the equation below in simplest radical form: <span class="math">3(x<sup>2</sup> + 6) = -63</span>',
        options: [
          { id: 'A', html: '<span class="math">&plusmn;' + rad(27) + 'i</span>' },
          { id: 'B', html: '<span class="math">&plusmn;3i' + rad(3) + '</span>' },
          { id: 'C', html: '<span class="math">&plusmn;9i' + rad(3) + '</span>' },
          { id: 'D', html: '<span class="math">&plusmn;3' + rad(3) + '</span>' },
          { id: 'E', html: 'None of these' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'Not in simplest radical form: √27 = √(9·3) = 3√3.',
          B: 'Correct! x² + 6 = -21 → x² = -27 → x = ±√(-9·3) = ±3i√3.',
          C: 'You pulled out 9 instead of taking √9 = 3.',
          D: 'You dropped i when taking the square root of a negative number (-27).',
          E: 'Choice B is the exact simplified answer.'
        },
        explain: 'Divide by 3: x² + 6 = -21 → x² = -27 → x = ±√(-9·3) = ±3i√3.'
      },
      {
        num: 4, tier: 'Tier 3', section: 'sec1', multi: true, kind: 'mc', graphOptions: true,
        prompt: 'Which graph(s) below would have equations with: <strong>Feature #1: positive "a"</strong>, <strong>Feature #2: positive "c"</strong>, <strong>Feature #3: 2 real solutions</strong>? Select all that apply.',
        options: [
          { id: 'A', svg: { kind: 'parabola', a: 0.5, b: -3, c: 3, range: 5 } },
          { id: 'B', svg: { kind: 'parabola', a: -0.5, b: 3, c: -2, range: 5 } },
          { id: 'C', svg: { kind: 'parabola', a: 0.5, b: 3, c: 2.5, range: 5 } },
          { id: 'D', svg: { kind: 'parabola', a: 1, b: -2, c: 3, range: 5 } },
          { id: 'E', html: 'All of these' }
        ],
        ans: ['A', 'C'],
        optionFeedback: {
          A: 'Correct! Opens upward (a > 0), y-intercept above 0 (c > 0), and 2 x-intercepts (2 real solutions).',
          B: 'Graph B opens downward (a < 0) and has a negative y-intercept (c < 0).',
          C: 'Correct! Opens upward (a > 0), y-intercept above 0 (c > 0), and crosses the x-axis twice.',
          D: 'Graph D never crosses the x-axis (0 real solutions instead of 2).',
          E: 'Not all graphs match—B opens downward and D has 0 x-intercepts.'
        },
        explain: 'Both A and C open upward (a > 0), cross the y-axis above 0 (c > 0), and cross the x-axis twice (2 real solutions).'
      },
      {
        num: 5, tier: 'Tier 2', section: 'sec2', multi: true, kind: 'mc', graphOptions: true,
        prompt: 'Which graph(s) below would have an equation with a <strong>discriminant of zero</strong>? Select all that apply.',
        options: [
          { id: 'A', svg: { kind: 'parabola', a: 1, b: -6, c: 9, range: 5 } },
          { id: 'B', svg: { kind: 'parabola', a: -1, b: 2, c: 2, range: 5 } },
          { id: 'C', svg: { kind: 'parabola', a: 1, b: 2, c: 3, range: 5 } },
          { id: 'D', svg: { kind: 'parabola', a: -1, b: -4, c: -4, range: 5 } },
          { id: 'E', html: 'Cannot be determined without an equation.' }
        ],
        ans: ['A', 'D'],
        optionFeedback: {
          A: 'Correct! Vertex sits right on the x-axis (1 real solution), which means D = 0.',
          B: 'Graph B crosses the x-axis twice (2 real solutions → D > 0).',
          C: 'Graph C never touches the x-axis (0 real solutions → D < 0).',
          D: 'Correct! Touches the x-axis at exactly one point (1 real solution → D = 0).',
          E: 'You CAN determine the sign of D from the number of x-intercepts!'
        },
        explain: 'D = 0 means the vertex sits right on the x-axis (1 real solution). Both A and D touch the x-axis at just one point.'
      },
      {
        num: 6, tier: 'Tier 2', section: 'sec1', multi: true, kind: 'mc',
        prompt: 'Which of the equations below would result in a parabola with a vertex of <span class="math">(5, -2)</span>? Select all that apply.',
        options: [
          { id: 'A', html: '<span class="math">y = (x - 5)<sup>2</sup> - 2</span>' },
          { id: 'B', html: '<span class="math">y = (x - 3)(x - 7)</span>' },
          { id: 'C', html: '<span class="math">y = (x + 5)<sup>2</sup> - 2</span>' },
          { id: 'D', html: '<span class="math">y = 2x<sup>2</sup> - 20x + 48</span>' },
          { id: 'E', html: 'All of these' },
          { id: 'F', html: 'None of these' }
        ],
        ans: ['A', 'D'],
        optionFeedback: {
          A: 'Correct! Vertex form y = (x - 5)² - 2 directly has vertex (5, -2).',
          B: 'Midpoint of roots 3 and 7 is x = 5, but y = (5 - 3)(5 - 7) = (2)(-2) = -4, not -2.',
          C: 'Sign error on h: (x + 5)² - 2 has vertex (-5, -2), not (+5, -2).',
          D: 'Correct! x = 20/(2·2) = 5, and y = 2(25) - 100 + 48 = -2.',
          E: 'Incorrect—choices B and C do not have vertex (5, -2).',
          F: 'Both A and D have vertex (5, -2).'
        },
        explain: 'A is vertex form (5, -2). B has vertex (5, -4). C has vertex (-5, -2). D has x = 20/4 = 5 and y = 2(25) - 100 + 48 = -2.'
      },
      {
        num: 7, tier: 'Tier 2', section: 'sec1', multi: false, kind: 'mc',
        prompt: 'If a parabola has x-intercepts (real solutions) at <span class="math">x = -6</span> and <span class="math">x = 2</span>, which statement below is true?',
        options: [
          { id: 'A', html: 'The vertex must have two positive coordinates.' },
          { id: 'B', html: 'The axis of symmetry must be <span class="math">x = -2</span>.' },
          { id: 'C', html: 'The vertex must have a negative x-coordinate and a negative y-coordinate.' },
          { id: 'D', html: 'The axis of symmetry must be <span class="math">x = 4</span>.' },
          { id: 'E', html: 'None of these.' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'The vertex x-coordinate is (-6 + 2)/2 = -2 (negative), so it cannot have two positive coordinates.',
          B: 'Correct! Midpoint of -6 and 2 is (-6 + 2)/2 = -2.',
          C: 'If the parabola opens downward, the vertex y-coordinate will be positive, not negative.',
          D: 'You computed half-distance (2 - (-6))/2 = 4 instead of averaging (-6 + 2)/2 = -2.',
          E: 'Choice B is always true.'
        },
        explain: 'Axis of symmetry is the midpoint of the roots: (-6 + 2) / 2 = -2.'
      },
      {
        num: 8, tier: 'Tier 2', section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Rewrite the equation below in standard form: <span class="math">y - 6 = 3(2x + 1)<sup>2</sup> - 4</span>',
        options: [
          { id: 'A', html: '<span class="math">y = 12x<sup>2</sup> + 12x + 5</span>' },
          { id: 'B', html: '<span class="math">y = 12x<sup>2</sup> + 5</span>' },
          { id: 'C', html: '<span class="math">y = 12x<sup>2</sup> + 12x - 7</span>' },
          { id: 'D', html: '<span class="math">y = 6x<sup>2</sup> + 12x + 5</span>' },
          { id: 'E', html: '<span class="math">y = 3(2x + 1)<sup>2</sup> + 2</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! 3(4x² + 4x + 1) - 4 + 6 = 12x² + 12x + 3 + 2 = 12x² + 12x + 5.',
          B: 'You dropped the middle 12x term when squaring (2x + 1)².',
          C: 'Sign error moving -6 across the equals sign: you subtracted 6 (-1 - 6 = -7) instead of adding 6 (-1 + 6 = +5).',
          D: 'You forgot to square 2 in (2x)² = 4x² before multiplying by 3.',
          E: 'That is still vertex form—expand the square and collect like terms for standard form.'
        },
        explain: '(2x+1)² = 4x²+4x+1. Multiply by 3: 12x²+12x+3. Subtract 4: 12x²+12x-1. Add 6 to isolate y: y = 12x²+12x+5.'
      },
      {
        num: 9, tier: 'Tier 2', section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Determine if <span class="math">y = -2x<sup>2</sup> + 10x + 7</span> has a maximum or minimum, then calculate its value.',
        options: [
          { id: 'A', html: 'Minimum, 2.5' },
          { id: 'B', html: 'Maximum, 2.5' },
          { id: 'C', html: 'Minimum, 19.5' },
          { id: 'D', html: 'Maximum, 19.5' },
          { id: 'E', html: 'Maximum, 7' }
        ],
        ans: ['D'],
        optionFeedback: {
          A: 'a = -2 < 0 means Maximum, and 2.5 is only the x-coordinate.',
          B: '2.5 is only WHERE the maximum occurs (x = -10/-4). Plug x = 2.5 back in to get the y-value!',
          C: '19.5 is the right value, but a = -2 < 0 opens downward (Maximum, not Minimum).',
          D: 'Correct! a = -2 < 0 → Maximum; x = 2.5; y = -2(6.25) + 10(2.5) + 7 = 19.5.',
          E: '7 is the y-intercept c at x = 0, not the maximum at x = 2.5.'
        },
        explain: 'a = -2 < 0 → Maximum. x = -10 / (2·-2) = 2.5. Plug x = 2.5 back in: y = 19.5.'
      },
      {
        num: 10, tier: 'Tier 1', section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Solve the equation below by factoring: <span class="math">10x<sup>2</sup> + 11x - 6 = 0</span>',
        options: [
          { id: 'A', html: '-4 and 15' },
          { id: 'B', html: frac('-2', '5') + ' and ' + frac('3', '2') },
          { id: 'C', html: frac('-3', '2') + ' and ' + frac('2', '5') },
          { id: 'D', html: '-15 and 4' },
          { id: 'E', html: 'None of these' }
        ],
        ans: ['C'],
        optionFeedback: {
          A: '-4 and 15 are only the X-puzzle numbers (a·c = -60, b = 11)—finish factoring and solve for x.',
          B: 'You forgot to flip the signs when solving 2x + 3 = 0 and 5x - 2 = 0.',
          C: 'Correct! (2x + 3)(5x - 2) = 0 → x = -3/2 and x = 2/5.',
          D: 'Flipped X-puzzle numbers, not the roots of the equation.',
          E: 'Choice C lists the exact solutions.'
        },
        explain: 'a·c = -60, b = 11 → +15 and -4. Factoring gives (2x + 3)(5x - 2) = 0, so x = -3/2 and x = 2/5.'
      },
      {
        num: 11, tier: 'Tier 1', section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Solve the equation below by completing the square: <span class="math">x<sup>2</sup> + 12x + 15 = 59</span>',
        options: [
          { id: 'A', html: '<span class="math">-6 + 4' + rad(5) + ' and -6 - 4' + rad(5) + '</span>' },
          { id: 'B', html: '-14 and 2' },
          { id: 'C', html: '<span class="math">-6 + 2' + rad(20) + ' and -6 - 2' + rad(20) + '</span>' },
          { id: 'D', html: '<span class="math">6 + 4' + rad(5) + ' and 6 - 4' + rad(5) + '</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! (x + 6)² = 44 + 36 = 80 → x = -6 ± √(16·5) = -6 ± 4√5.',
          B: 'Add (12/2)² = 36 to both sides to get (x + 6)² = 44 + 36 = 80 (not 64). Solving (x + 6)² = 64 gives -14 and 2.',
          C: '√20 is not simplified yet (√20 = 2√5, so 2·2√5 = 4√5).',
          D: 'Sign error moving +6 to the right side of x + 6 = ±4√5.'
        },
        explain: 'x² + 12x = 44. Add (12/2)² = 36 to both sides: (x + 6)² = 80 → x = -6 ± 4√5.'
      },
      {
        num: 12, tier: 'Tier 1', section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Solve using the quadratic formula, rounded to the nearest hundredth (0.01): <span class="math">2x<sup>2</sup> - 7x + 1 = 0</span>',
        options: [
          { id: 'A', html: '-3.35 and -0.15' },
          { id: 'B', html: '0.15 and 3.35' },
          { id: 'C', html: '0.30 and 6.70' },
          { id: 'D', html: '0.14 and 3.36' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'Sign error on -b: because b = -7, -b = +7, not -7.',
          B: 'Correct! x = (7 ± √41)/4 ≈ 0.15 and 3.35.',
          C: 'Denominator error: you divided by a = 2 instead of 2a = 4.',
          D: 'Check your discriminant or rounding: (7 - 6.403)/4 = 0.149 → 0.15 and (7 + 6.403)/4 = 3.351 → 3.35.'
        },
        explain: 'D = (-7)² - 4(2)(1) = 41. x = (7 ± √41)/4 ≈ 0.15 and 3.35.'
      },
      {
        num: 13, tier: 'Tier 2', section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Calculate the discriminant of <span class="math">4x<sup>2</sup> + 6x + 2 = -7</span> and determine the number and type of solutions.',
        options: [
          { id: 'A', html: '180; 2 real solutions' },
          { id: 'B', html: '-108; 1 complex solution' },
          { id: 'C', html: '-108; 2 complex solutions' },
          { id: 'D', html: '4; 2 real solutions' },
          { id: 'E', html: '-44; 2 complex solutions' }
        ],
        ans: ['C'],
        optionFeedback: {
          A: 'You added +4ac (36 + 144 = 180) instead of subtracting -4ac.',
          B: 'Complex solutions always come in pairs (±), so D = -108 gives 2 complex solutions.',
          C: 'Correct! 4x² + 6x + 9 = 0 → D = 36 - 4(4)(9) = -108 → 2 complex solutions.',
          D: 'You used c = 2 without moving -7 to the left side first!',
          E: 'You subtracted 7 instead of adding 7 when moving -7 to the left side (2 - 7 = -5 vs 2 + 7 = 9).'
        },
        explain: 'Set = 0 first: 4x² + 6x + 9 = 0. D = (6)² - 4(4)(9) = 36 - 144 = -108 → 2 complex solutions.'
      },
      {
        num: 14, tier: 'Tier 1', section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Solve using the quadratic formula in simplest radical form: <span class="math">3x<sup>2</sup> - 12x + 5 = 0</span>',
        options: [
          { id: 'A', html: frac('6 &plusmn; ' + rad(21), '3') },
          { id: 'B', html: frac('6 &plusmn; 2' + rad(21), '3') },
          { id: 'C', html: frac('-6 &plusmn; ' + rad(21), '3') },
          { id: 'D', html: frac('6 &plusmn; ' + rad(84), '3') },
          { id: 'E', html: 'None of these' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! (12 ± 2√21)/6 divides cleanly by 2 → (6 ± √21)/3.',
          B: 'Triangle Rule reminder: divide ALL three outside numbers (12, 2, and 6) by 2, not just 12 and 6.',
          C: 'Sign error on -b: b = -12 gives -b = +12, not -12.',
          D: 'Simplify √84 = 2√21 before reducing.',
          E: 'Choice A is the exact simplified answer.'
        },
        explain: 'D = 144 - 60 = 84 = 4·21 → √84 = 2√21. x = (12 ± 2√21)/6 = (6 ± √21)/3.'
      },
      {
        num: 15, tier: 'Tier 1', section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
        prompt: 'Which is the graph of <span class="math">f(x) = x<sup>2</sup> - 6x + 7</span>?',
        options: [
          { id: 'A', svg: { kind: 'parabola', a: -1, b: 6, c: -7, range: 6 } },
          { id: 'B', svg: { kind: 'parabola', a: 1, b: 6, c: 7, range: 6 } },
          { id: 'C', svg: { kind: 'parabola', a: 1, b: -6, c: 7, range: 6 } },
          { id: 'D', svg: { kind: 'parabola', a: 1, b: -6, c: 11, range: 6 } }
        ],
        ans: ['C'],
        optionFeedback: {
          A: 'a = +1 opens upward, not downward.',
          B: 'Sign error on vertex x: x = -(-6)/2 = +3, not -3.',
          C: 'Correct! Vertex (3, -2), opens upward, y-intercept (0, 7).',
          D: 'Check y at x = 3: 9 - 18 + 7 = -2, not +2.'
        },
        explain: 'Vertex x = 6/2 = 3, y = 9 - 18 + 7 = -2, opens upward → Graph C.'
      },
      {
        num: 16, tier: 'Tier 1', section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
        prompt: 'Which graph represents <span class="math">y &ge; x<sup>2</sup> + 2x - 3</span>?',
        options: [
          { id: 'A', svg: { kind: 'parabola', a: 1, b: 2, c: -3, range: 5, dashed: true, shade: 'inside' } },
          { id: 'B', svg: { kind: 'parabola', a: 1, b: 2, c: -3, range: 5, dashed: false, shade: 'outside' } },
          { id: 'C', svg: { kind: 'parabola', a: 1, b: 2, c: -3, range: 5, dashed: false, shade: 'inside' } },
          { id: 'D', svg: { kind: 'parabola', a: 1, b: -2, c: -3, range: 5, dashed: false, shade: 'inside' } }
        ],
        ans: ['C'],
        optionFeedback: {
          A: '≥ includes the equal bar, so the boundary must be SOLID, not dashed.',
          B: 'Test (0, 0): 0 ≥ -3 is TRUE, and (0, 0) lies inside the curve, so shade Inside.',
          C: 'Correct! Vertex (-1, -4), SOLID line (≥), and (0, 0) satisfies 0 ≥ -3 → shade Inside.',
          D: 'Wrong vertex x-coordinate: x = -2/2 = -1, not +1.'
        },
        explain: 'Vertex (-1, -4). Symbol ≥ means SOLID boundary. Test (0, 0): 0 ≥ -3 is TRUE → shade Inside.'
      },
      {
        num: 17, tier: 'Tier 1', section: 'sec2', kind: 'cubic_factor',
        prompt: 'Write the fully factored version of the polynomial below: <span class="math">16x<sup>3</sup> - 4x<sup>2</sup> - 12x</span>',
        coeffs: [16, -4, -12, 0],
        ansDisplay: '4x(4x + 3)(x - 1)',
        explain: 'Pull out the biggest number and x shared by every term (4x): 4x(4x² - x - 3). Then factor the inside part: 4x(4x + 3)(x - 1).'
      },
      {
        num: 18, tier: 'Tier 1', section: 'sec3', kind: 'graph_eq',
        prompt: 'Graph the quadratic equation <span class="math">f(x) = -2(x - 2)<sup>2</sup> + 5</span>. Complete the vertex-centered 5-point table (place the VERTEX in the center) and plot all 5 points.',
        a: -2, b: 8, c: -3, h: 2, k: 5,
        pts: [[0,-3],[1,3],[2,5],[3,3],[4,-3]],
        explain: 'Center vertex (2, 5); table points (0,-3), (1,3), (2,5), (3,3), (4,-3); opens downward.'
      },
      {
        num: 19, tier: 'Tier 1', section: 'sec3', kind: 'graph_eq',
        prompt: 'Graph the quadratic equation <span class="math">f(x) = 2x<sup>2</sup> + 8x + 5</span>. Complete the vertex-centered 5-point table (place the VERTEX in the center) and plot all 5 points.',
        a: 2, b: 8, c: 5, h: -2, k: -3,
        pts: [[-4,5],[-3,-1],[-2,-3],[-1,-1],[0,5]],
        explain: 'Vertex x = -8/4 = -2, y = 2(4) - 16 + 5 = -3 → (-2, -3). Symmetrical points: (-4,5), (-3,-1), (-2,-3), (-1,-1), (0,5).'
      },
      {
        num: 20, tier: 'Tier 1', section: 'sec3', kind: 'graph_ineq',
        prompt: 'Graph the quadratic inequality <span class="math">y &lt; -x<sup>2</sup> - 2x + 3</span>. Provide a vertex-centered 5-point table, plot 5 points, select SOLID/DASHED, test (0, 0), and shade.',
        a: -1, b: -2, c: 3, h: -1, k: 4,
        pts: [[-3,0],[-2,3],[-1,4],[0,3],[1,0]],
        ansLine: 'DASHED', ansTest: 'TRUE', ansShade: 'Inside',
        explain: 'Vertex (-1, 4); points (-3,0),(-2,3),(-1,4),(0,3),(1,0); DASHED (<); test (0,0): 0 < 3 is TRUE → shade Inside.'
      }
    ]
  },

  // Practice Test B (Wholesale from attached Mod 3 applet + per-choice error pointers)
  testB: {
    id: 'testB',
    title: 'Practice Test B',
    subtitle: '20 new questions · Second full practice test.',
    items: [
      {
        num: 1, tier: 'Tier 3', section: 'sec1', multi: true, kind: 'mc',
        prompt: 'Which of the following equations will have a <strong>minimum AND 2 real solutions (x-intercepts)</strong>? Select all that apply.',
        options: [
          { id: 'A', html: '<span class="math">y = 4(x + 5)<sup>2</sup> - 9</span>' },
          { id: 'B', html: '<span class="math">y = -3(x - 2)<sup>2</sup> + 12</span>' },
          { id: 'C', html: '<span class="math">y = 2(x - 6)<sup>2</sup> + 3</span>' },
          { id: 'D', html: '<span class="math">y = (x - 4)<sup>2</sup> - 1</span>' },
          { id: 'E', html: 'None of these' }
        ],
        ans: ['A', 'D'],
        optionFeedback: {
          A: 'Correct! a = 4 > 0 gives a minimum, and vertex (-5, -9) is below the x-axis so it crosses twice.',
          B: 'a = -3 < 0 opens downward, giving a MAXIMUM instead of a minimum.',
          C: 'a = 2 > 0 opens upward from vertex (6, +3), staying above the x-axis with 0 real solutions.',
          D: 'Correct! a = 1 > 0 gives a minimum and vertex y = -1 < 0 gives 2 x-intercepts.',
          E: 'Both A and D have a minimum and 2 real solutions.'
        },
        explain: 'Minimum requires a > 0 (eliminates B). Two real solutions when opening up requires vertex k < 0: A has k = -9 and D has k = -1.'
      },
      {
        num: 2, tier: 'Tier 2', section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Given <span class="math">f(x) = 2x<sup>2</sup> - x - 3</span>, find the average rate of change for the interval <span class="math">[-1, 4]</span>.',
        options: [
          { id: 'A', html: '5' },
          { id: 'B', html: '-5' },
          { id: 'C', html: frac('1', '5') },
          { id: 'D', html: frac('25', '3') },
          { id: 'E', html: 'None of these' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! f(-1) = 2(1) - (-1) - 3 = 0, f(4) = 32 - 4 - 3 = 25, and (25 - 0)/(4 - (-1)) = 25/5 = 5.',
          B: 'Sign error in slope subtraction: (0 - 25)/5 = -5 reverses the order of numerator vs denominator.',
          C: 'You inverted Δx/Δy = 5/25 instead of Δy/Δx = 25/5.',
          D: 'Denominator error: 4 - (-1) = 5, not 3.',
          E: 'Choice A (5) is the exact value.'
        },
        explain: 'f(-1) = 0, f(4) = 25. AROC = (25 - 0) / (4 - (-1)) = 25 / 5 = 5.'
      },
      {
        num: 3, tier: 'Tier 3', section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Solve the equation below in simplest radical form: <span class="math">5(x<sup>2</sup> + 4) = -180</span>',
        options: [
          { id: 'A', html: '<span class="math">&plusmn;' + rad(40) + 'i</span>' },
          { id: 'B', html: '<span class="math">&plusmn;4i' + rad(10) + '</span>' },
          { id: 'C', html: '<span class="math">&plusmn;2i' + rad(10) + '</span>' },
          { id: 'D', html: '<span class="math">&plusmn;2' + rad(10) + '</span>' },
          { id: 'E', html: 'None of these' }
        ],
        ans: ['C'],
        optionFeedback: {
          A: 'Simplify √40 = √(4·10) = 2√10.',
          B: 'You pulled out 4 without taking its square root (√4 = 2).',
          C: 'Correct! x² + 4 = -36 → x² = -40 → x = ±2i√10.',
          D: 'Missing i—the square root of negative 40 requires i.',
          E: 'Choice C is the exact answer.'
        },
        explain: 'Divide by 5: x² + 4 = -36 → x² = -40 → x = ±√(-4·10) = ±2i√10.'
      },
      {
        num: 4, tier: 'Tier 3', section: 'sec1', multi: true, kind: 'mc', graphOptions: true,
        prompt: 'Which graph(s) below would have equations with: <strong>Feature #1: negative "a"</strong>, <strong>Feature #2: negative "c"</strong>, <strong>Feature #3: 2 real solutions</strong>? Select all that apply.',
        options: [
          { id: 'A', svg: { kind: 'parabola', a: -0.5, b: 3, c: -2.5, range: 5 } },
          { id: 'B', svg: { kind: 'parabola', a: -0.5, b: -3, c: -2.5, range: 5 } },
          { id: 'C', svg: { kind: 'parabola', a: -1, b: 2, c: 2, range: 5 } },
          { id: 'D', svg: { kind: 'parabola', a: 0.5, b: -2, c: -1, range: 5 } },
          { id: 'E', html: 'All of these' }
        ],
        ans: ['A', 'B'],
        optionFeedback: {
          A: 'Correct! Opens downward (a < 0), y-intercept below 0 (c < 0), and crosses the x-axis twice.',
          B: 'Correct! Opens downward (a < 0), y-intercept below 0 (c < 0), and 2 x-intercepts.',
          C: 'Graph C crosses the y-axis ABOVE 0 (c > 0), failing negative c.',
          D: 'Graph D opens upward (a > 0), failing negative a.',
          E: 'Only A and B satisfy all three features.'
        },
        explain: 'A and B both open downward (a < 0), cross the y-axis below 0 (c < 0), and cross the x-axis twice.'
      },
      {
        num: 5, tier: 'Tier 2', section: 'sec2', multi: true, kind: 'mc', graphOptions: true,
        prompt: 'Which graph(s) below would have an equation with a <strong>discriminant of zero</strong>? Select all that apply.',
        options: [
          { id: 'A', svg: { kind: 'parabola', a: 1, b: 0, c: 2, range: 5 } },
          { id: 'B', svg: { kind: 'parabola', a: 1, b: 6, c: 9, range: 5 } },
          { id: 'C', svg: { kind: 'parabola', a: -1, b: 2, c: -1, range: 5 } },
          { id: 'D', svg: { kind: 'parabola', a: -1, b: -2, c: 3, range: 5 } },
          { id: 'E', html: 'Cannot be determined without an equation.' }
        ],
        ans: ['B', 'C'],
        optionFeedback: {
          A: 'Graph A has 0 x-intercepts, which means D < 0.',
          B: 'Correct! Touches the x-axis at 1 point (-3, 0), so D = 0.',
          C: 'Correct! Touches the x-axis at 1 point (1, 0), so D = 0.',
          D: 'Graph D crosses the x-axis twice (D > 0).',
          E: 'Counting x-intercepts determines whether D > 0, D = 0, or D < 0.'
        },
        explain: 'D = 0 corresponds to a vertex touching the x-axis at exactly one point (B and C).'
      },
      {
        num: 6, tier: 'Tier 2', section: 'sec1', multi: true, kind: 'mc',
        prompt: 'Which of the equations below would result in a parabola with a vertex of <span class="math">(-2, -6)</span>? Select all that apply.',
        options: [
          { id: 'A', html: '<span class="math">y = (x + 2)<sup>2</sup> - 6</span>' },
          { id: 'B', html: '<span class="math">y = (x + 5)(x - 1)</span>' },
          { id: 'C', html: '<span class="math">y = 3x<sup>2</sup> + 12x + 6</span>' },
          { id: 'D', html: '<span class="math">y = (x - 2)<sup>2</sup> - 6</span>' },
          { id: 'E', html: 'All of these' },
          { id: 'F', html: 'None of these' }
        ],
        ans: ['A', 'C'],
        optionFeedback: {
          A: 'Correct! (x + 2)² - 6 directly gives vertex (-2, -6).',
          B: 'Axis is x = (-5 + 1)/2 = -2, but y = (-2 + 5)(-2 - 1) = (3)(-3) = -9, not -6.',
          C: 'Correct! x = -12/6 = -2, and y = 3(4) - 24 + 6 = -6.',
          D: 'Sign error on h: (x - 2)² - 6 has vertex (+2, -6), not (-2, -6).',
          E: 'B has vertex (-2, -9) and D has vertex (2, -6).',
          F: 'Both A and C have vertex (-2, -6).'
        },
        explain: 'A is vertex form (-2, -6). C has x = -12/6 = -2 and y = 3(4) - 24 + 6 = -6.'
      },
      {
        num: 7, tier: 'Tier 2', section: 'sec1', multi: false, kind: 'mc',
        prompt: 'If a parabola has x-intercepts (real solutions) at <span class="math">x = -1</span> and <span class="math">x = 9</span>, which statement below is true?',
        options: [
          { id: 'A', html: 'The vertex must have two positive coordinates.' },
          { id: 'B', html: 'The axis of symmetry must be <span class="math">x = 4</span>.' },
          { id: 'C', html: 'The vertex must have a positive x-coordinate and a negative y-coordinate.' },
          { id: 'D', html: 'The axis of symmetry must be <span class="math">x = 5</span>.' },
          { id: 'E', html: 'None of these.' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'If the parabola opens upward, the vertex y-coordinate is negative, so both coordinates are not guaranteed positive.',
          B: 'Correct! Midpoint of -1 and 9 is (-1 + 9)/2 = 4.',
          C: 'If the parabola opens downward, the vertex y-coordinate is positive.',
          D: 'You used half-distance (9 - (-1))/2 = 5 instead of the midpoint (-1 + 9)/2 = 4.',
          E: 'Choice B is always true.'
        },
        explain: 'Axis of symmetry is the midpoint of the solutions: (-1 + 9) / 2 = 4.'
      },
      {
        num: 8, tier: 'Tier 2', section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Rewrite the equation below in standard form: <span class="math">y + 7 = 2(3x - 4)<sup>2</sup> - 5</span>',
        options: [
          { id: 'A', html: '<span class="math">y = 18x<sup>2</sup> - 48x + 20</span>' },
          { id: 'B', html: '<span class="math">y = 18x<sup>2</sup> - 48x + 34</span>' },
          { id: 'C', html: '<span class="math">y = 18x<sup>2</sup> + 20</span>' },
          { id: 'D', html: '<span class="math">y = 9x<sup>2</sup> - 24x + 20</span>' },
          { id: 'E', html: '<span class="math">y = 2(3x - 4)<sup>2</sup> - 12</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! 2(9x² - 24x + 16) - 5 - 7 = 18x² - 48x + 32 - 12 = 18x² - 48x + 20.',
          B: 'Sign error moving +7: you added 7 (27 + 7 = 34) instead of subtracting 7 (27 - 7 = 20).',
          C: 'You dropped the -48x middle term when expanding (3x - 4)².',
          D: 'You forgot to multiply 9x² - 24x by the leading 2.',
          E: 'That is vertex form—expand and simplify to standard form.'
        },
        explain: '(3x-4)² = 9x²-24x+16. Multiply by 2: 18x²-48x+32. Subtract 5 and 7 → y = 18x² - 48x + 20.'
      },
      {
        num: 9, tier: 'Tier 2', section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Determine if <span class="math">y = 2x<sup>2</sup> + 10x + 3</span> has a maximum or minimum, then calculate its value.',
        options: [
          { id: 'A', html: 'Minimum, -2.5' },
          { id: 'B', html: 'Maximum, -2.5' },
          { id: 'C', html: 'Minimum, -9.5' },
          { id: 'D', html: 'Maximum, -9.5' },
          { id: 'E', html: 'Minimum, 3' }
        ],
        ans: ['C'],
        optionFeedback: {
          A: '-2.5 is only the x-coordinate! Plug x = -2.5 back into y to get the minimum value.',
          B: 'a = 2 > 0 gives a Minimum, and -2.5 is x rather than y.',
          C: 'Correct! a = 2 > 0 → Minimum; x = -10/4 = -2.5; y = 2(6.25) - 25 + 3 = -9.5.',
          D: 'Value -9.5 is correct, but a = 2 > 0 opens upward (Minimum).',
          E: '3 is the y-intercept at x = 0, not the minimum value.'
        },
        explain: 'a = 2 > 0 → Minimum. x = -10/4 = -2.5. y = 2(6.25) + 10(-2.5) + 3 = -9.5.'
      },
      {
        num: 10, tier: 'Tier 1', section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Solve the equation below by factoring: <span class="math">15x<sup>2</sup> - 19x + 6 = 0</span>',
        options: [
          { id: 'A', html: '-10 and -9' },
          { id: 'B', html: frac('3', '5') + ' and ' + frac('2', '3') },
          { id: 'C', html: frac('-3', '5') + ' and ' + frac('-2', '3') },
          { id: 'D', html: frac('5', '3') + ' and ' + frac('3', '2') },
          { id: 'E', html: 'None of these' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: '-10 and -9 are only the X-puzzle numbers for a·c = 90 and b = -19; finish factoring and solve for x.',
          B: 'Correct! (5x - 3)(3x - 2) = 0 → x = 3/5 and x = 2/3.',
          C: 'Sign error when solving 5x - 3 = 0 and 3x - 2 = 0.',
          D: 'Inverted fractions when solving 5x - 3 = 0 (divide by 5, not 3).',
          E: 'Choice B is correct.'
        },
        explain: 'a·c = 90, b = -19 → -10 and -9. Factoring gives (5x - 3)(3x - 2) = 0 → x = 3/5 and x = 2/3.'
      },
      {
        num: 11, tier: 'Tier 1', section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Solve the equation below by completing the square: <span class="math">x<sup>2</sup> - 18x + 17 = 64</span>',
        options: [
          { id: 'A', html: '<span class="math">9 + 8' + rad(2) + ' and 9 - 8' + rad(2) + '</span>' },
          { id: 'B', html: '<span class="math">-9 + 8' + rad(2) + ' and -9 - 8' + rad(2) + '</span>' },
          { id: 'C', html: '<span class="math">9 + 4' + rad(8) + ' and 9 - 4' + rad(8) + '</span>' },
          { id: 'D', html: '1 and 17' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! x² - 18x = 47 → add 81 to both sides: (x - 9)² = 128 → x = 9 ± 8√2.',
          B: 'Sign error moving -9 from (x - 9) = ±8√2.',
          C: '√8 is not simplified yet (√8 = 2√2, so 4·2√2 = 8√2).',
          D: 'You took √64 = ±8 without subtracting 17 and adding 81 to the right side.'
        },
        explain: 'x² - 18x = 47. Add (-9)² = 81 to both sides: (x - 9)² = 128 → x = 9 ± 8√2.'
      },
      {
        num: 12, tier: 'Tier 1', section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Solve using the quadratic formula, rounded to the nearest hundredth (0.01): <span class="math">4x<sup>2</sup> + 3x - 5 = 0</span>',
        options: [
          { id: 'A', html: '-0.80 and 1.55' },
          { id: 'B', html: '-1.55 and 0.80' },
          { id: 'C', html: '-1.56 and 0.81' },
          { id: 'D', html: '-3.11 and 1.61' }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'Sign error on -b: b = +3 means -b = -3, not +3.',
          B: 'Correct! (-3 ± √89)/8 ≈ -1.55 and 0.80.',
          C: 'Check rounding: -1.554 rounds to -1.55 and 0.804 rounds to 0.80.',
          D: 'You divided by a = 4 instead of 2a = 8.'
        },
        explain: 'D = 9 - 4(4)(-5) = 89. x = (-3 ± √89)/8 ≈ -1.55 and 0.80.'
      },
      {
        num: 13, tier: 'Tier 2', section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Calculate the discriminant of <span class="math">2x<sup>2</sup> - 8x + 5 = -11</span> and determine the number and type of solutions.',
        options: [
          { id: 'A', html: '112; 2 real solutions' },
          { id: 'B', html: '-64; 1 complex solution' },
          { id: 'C', html: '-64; 2 complex solutions' },
          { id: 'D', html: '192; 2 real solutions' },
          { id: 'E', html: '24; 2 real solutions' }
        ],
        ans: ['C'],
        optionFeedback: {
          A: 'Move -11 to the left side by adding 11 to 5 to get c = 16 (not subtracting 11 to get c = -6).',
          B: 'Complex solutions always come in pairs (±), so D = -64 gives 2 complex solutions.',
          C: 'Correct! 2x² - 8x + 16 = 0 → D = 64 - 4(2)(16) = -64 → 2 complex solutions.',
          D: 'You added +4ac (64 + 128 = 192) instead of subtracting -4ac.',
          E: 'You used c = 5 directly without moving -11 to make the equation equal 0.'
        },
        explain: 'Set = 0 first: 2x² - 8x + 16 = 0. D = (-8)² - 4(2)(16) = 64 - 128 = -64 → 2 complex solutions.'
      },
      {
        num: 14, tier: 'Tier 1', section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Solve using the quadratic formula in simplest radical form: <span class="math">4x<sup>2</sup> + 8x - 3 = 0</span>',
        options: [
          { id: 'A', html: frac('-2 &plusmn; ' + rad(7), '2') },
          { id: 'B', html: frac('-2 &plusmn; 2' + rad(7), '2') },
          { id: 'C', html: frac('2 &plusmn; ' + rad(7), '2') },
          { id: 'D', html: frac('-8 &plusmn; ' + rad(112), '8') },
          { id: 'E', html: 'None of these' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! (-8 ± 4√7)/8 divides all three outside numbers by 4 → (-2 ± √7)/2.',
          B: 'You divided -8 and 8 by 4, but divided 4 in 4√7 by 2 instead of 4.',
          C: 'Sign error on -b: b = +8 gives -b = -8.',
          D: 'Simplify √112 = 4√7 and reduce by 4.',
          E: 'Choice A is correct.'
        },
        explain: 'D = 64 - 4(4)(-3) = 112 = 16·7 → √112 = 4√7. x = (-8 ± 4√7)/8 = (-2 ± √7)/2.'
      },
      {
        num: 15, tier: 'Tier 1', section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
        prompt: 'Which is the graph of <span class="math">f(x) = -x<sup>2</sup> + 4x - 1</span>?',
        options: [
          { id: 'A', svg: { kind: 'parabola', a: -1, b: -4, c: -1, range: 5 } },
          { id: 'B', svg: { kind: 'parabola', a: -1, b: 4, c: -1, range: 5 } },
          { id: 'C', svg: { kind: 'parabola', a: 1, b: -4, c: 1, range: 5 } },
          { id: 'D', svg: { kind: 'parabola', a: -1, b: 4, c: -5, range: 5 } }
        ],
        ans: ['B'],
        optionFeedback: {
          A: 'Sign error on vertex x: -4/(2·-1) = +2, not -2.',
          B: 'Correct! Vertex (2, 3), opens downward, y-intercept (0, -1).',
          C: 'a = -1 opens downward, not upward.',
          D: 'Check y at x = 2: -(2)² + 4(2) - 1 = -4 + 8 - 1 = +3, not -1.'
        },
        explain: 'Vertex x = -4/(2·-1) = 2, y = -4 + 8 - 1 = 3, opens downward → Graph B.'
      },
      {
        num: 16, tier: 'Tier 1', section: 'sec3', multi: false, kind: 'mc', graphOptions: true,
        prompt: 'Which graph represents <span class="math">y &le; -x<sup>2</sup> - 4x - 1</span>?',
        options: [
          { id: 'A', svg: { kind: 'parabola', a: -1, b: -4, c: -1, range: 5, dashed: true, shade: 'inside' } },
          { id: 'B', svg: { kind: 'parabola', a: -1, b: -4, c: -1, range: 5, dashed: false, shade: 'inside' } },
          { id: 'C', svg: { kind: 'parabola', a: -1, b: -4, c: -1, range: 5, dashed: false, shade: 'outside' } },
          { id: 'D', svg: { kind: 'parabola', a: -1, b: 4, c: -1, range: 5, dashed: false, shade: 'inside' } }
        ],
        ans: ['B'],
        optionFeedback: {
          A: '≤ includes the equal bar, so use a SOLID boundary.',
          B: 'Correct! Vertex (-2, 3), SOLID boundary, and (0, 0) gives 0 ≤ -1 (FALSE) → shade Inside.',
          C: '0 ≤ -1 is FALSE, so shade the side opposite (0, 0), which is Inside.',
          D: 'Wrong vertex x: x = -(-4)/(2·-1) = -2, not +2.'
        },
        explain: 'Vertex (-2, 3). Symbol ≤ means SOLID. Test (0, 0): 0 ≤ -1 is FALSE → shade Inside.'
      },
      {
        num: 17, tier: 'Tier 1', section: 'sec2', kind: 'cubic_factor',
        prompt: 'Write the fully factored version of the polynomial below: <span class="math">18x<sup>3</sup> + 3x<sup>2</sup> - 36x</span>',
        coeffs: [18, 3, -36, 0],
        ansDisplay: '3x(2x + 3)(3x - 4)',
        explain: 'Pull out the biggest number and x shared by every term (3x): 3x(6x² + x - 12). Then factor the inside part: 3x(2x + 3)(3x - 4).'
      },
      {
        num: 18, tier: 'Tier 1', section: 'sec3', kind: 'graph_eq',
        prompt: 'Graph the quadratic equation <span class="math">f(x) = 2(x + 1)<sup>2</sup> - 4</span>. Complete the vertex-centered 5-point table (place the VERTEX in the center) and plot all 5 points.',
        a: 2, b: 4, c: -2, h: -1, k: -4,
        pts: [[-3,4],[-2,-2],[-1,-4],[0,-2],[1,4]],
        explain: 'Center vertex (-1, -4); points (-3,4), (-2,-2), (-1,-4), (0,-2), (1,4); opens upward.'
      },
      {
        num: 19, tier: 'Tier 1', section: 'sec3', kind: 'graph_eq',
        prompt: 'Graph the quadratic equation <span class="math">f(x) = -x<sup>2</sup> + 6x - 5</span>. Complete the vertex-centered 5-point table (place the VERTEX in the center) and plot all 5 points.',
        a: -1, b: 6, c: -5, h: 3, k: 4,
        pts: [[1,0],[2,3],[3,4],[4,3],[5,0]],
        explain: 'Vertex x = -6/(2·-1) = 3, y = -9 + 18 - 5 = 4 → (3, 4). Symmetrical points: (1,0), (2,3), (3,4), (4,3), (5,0).'
      },
      {
        num: 20, tier: 'Tier 1', section: 'sec3', kind: 'graph_ineq',
        prompt: 'Graph the quadratic inequality <span class="math">y &gt; x<sup>2</sup> - 4x + 2</span>. Provide a vertex-centered 5-point table, plot 5 points, select SOLID/DASHED, test (0, 0), and shade.',
        a: 1, b: -4, c: 2, h: 2, k: -2,
        pts: [[0,2],[1,-1],[2,-2],[3,-1],[4,2]],
        ansLine: 'DASHED', ansTest: 'FALSE', ansShade: 'Inside',
        explain: 'Vertex (2, -2); points (0,2),(1,-1),(2,-2),(3,-1),(4,2); DASHED (>); test (0,0): 0 > 2 is FALSE → shade Inside.'
      }
    ]
  }
};

  return MOD3;
})();

const MOD4 = (() => {
// Module 4: Polynomials & Polynomial Functions
// 100% original questions modeled on Mod 4 skills (ZERO verbatim overlap with Algebra 2 - Mod 4.pdf)
// Every MC item includes error-derived distractors and prepared optionFeedback pointers.
const MOD4 = {
  id: 'mod4',
  number: 4,
  title: 'Module 4: Polynomials & Polynomial Functions',
  shortTitle: 'Polynomials',
  subtitle: 'Classifying polynomials, end behavior, zeros & turning points, polynomial arithmetic (+, -, ×), and synthetic/long division.',
  topTraps: [
    { title: 'Put Terms in Standard Order First', desc: 'Always find the HIGHEST exponent term (leading term), even if it is written in the middle!' },
    { title: 'Distribute the Minus Sign', desc: 'When subtracting polynomials, flip the sign of EVERY term inside the second parentheses.' },
    { title: 'Multiply Exponents by Adding', desc: 'Remember xᵃ · xᵇ = xᵃ⁺ᵇ (do not multiply exponents or drop terms).' },
    { title: 'Missing 0-Placeholders in Division', desc: 'If a power of x is missing (like 0x), put 0 in synthetic/long division!' },
    { title: 'Max Turning Points = Degree - 1', desc: 'A degree n polynomial can have at most n - 1 turning points.' }
  ],
  checklistItems: [
    'Classify polynomials by degree (constant, linear, quadratic, cubic, quartic, quintic) and term count',
    'Determine end behavior from the leading term (even/odd degree + positive/negative sign)',
    'Find real solutions (x-intercepts) and max turning points (n - 1)',
    'Add, subtract (distributing negatives), and multiply polynomials without missing terms',
    'Divide polynomials using synthetic division (with 0 placeholders) and long division'
  ],
  sections: [
    {
      id: 'sec1',
      title: '01 · Classification, End Behavior, Zeros & Turning Points',
      subtitle: 'Classify polynomials, read leading-term end behavior, zeros, and turning points.',
      concepts: [
        { id: 'c1_class', label: '1. Degree & Term Names', manipId: 'm4_classify', qIds: ['m4p1_1', 'm4p1_2', 'm4p1_3'] },
        { id: 'c1_end', label: '2. End Behavior & Turning Pts', manipId: 'm4_endbehavior', qIds: ['m4p1_4', 'm4p1_5', 'm4p1_6'] }
      ],
      practice: [
        {
          id: 'm4p1_1', tag: 'Classify Polynomial',
          prompt: 'Classify <span class="math">p(x) = -7x<sup>3</sup> + 5</span> by degree and number of terms.',
          type: 'multi_input',
          fields: [
            { key: 'deg', label: 'Degree name', kind: 'select', options: ['', 'linear', 'quadratic', 'cubic', 'quartic'], ans: 'cubic' },
            { key: 'terms', label: 'Term name', kind: 'select', options: ['', 'monomial', 'binomial', 'trinomial'], ans: 'binomial' }
          ],
          hint: 'Highest exponent 3 = cubic; 2 terms = binomial.',
          explain: '-7x³ + 5 is a cubic binomial.'
        },
        {
          id: 'm4p1_2', tag: 'Standard Form Degree',
          prompt: 'For <span class="math">f(x) = 4x<sup>2</sup> - 5x<sup>4</sup> + 2x - 8</span>, identify the leading coefficient and degree.',
          type: 'multi_input',
          fields: [
            { key: 'deg', label: 'Degree', placeholder: '4', ans: 4 },
            { key: 'lc', label: 'Leading coefficient', placeholder: '-5', ans: -5 }
          ],
          hint: 'Reorder from highest exponent to lowest: -5x⁴ + 4x² + 2x - 8.',
          explain: 'Degree is 4 and leading coefficient is -5.'
        },
        {
          id: 'm4p1_3', tag: 'Spot Polynomial Types',
          prompt: 'Identify <span class="math">q(x) = 6x<sup>2</sup> - 9x + 2</span>.',
          type: 'multi_input',
          fields: [
            { key: 'name', label: 'Classification', kind: 'select', options: ['', 'quadratic trinomial', 'cubic binomial', 'quadratic binomial', 'linear trinomial'], ans: 'quadratic trinomial' }
          ],
          hint: 'Degree 2 = quadratic; 3 terms = trinomial.',
          explain: '6x² - 9x + 2 is a quadratic trinomial.'
        },
        {
          id: 'm4p1_4', tag: 'End Behavior (Out-of-Order)',
          prompt: 'For <span class="math">f(x) = 3x<sup>2</sup> - 4x<sup>3</sup> + 7</span>, identify the end behavior.',
          type: 'multi_input',
          fields: [
            { key: 'left', label: 'Left end (x → -∞)', kind: 'select', options: ['', 'Up (+∞)', 'Down (-∞)'], ans: 'Up (+∞)' },
            { key: 'right', label: 'Right end (x → +∞)', kind: 'select', options: ['', 'Up (+∞)', 'Down (-∞)'], ans: 'Down (-∞)' }
          ],
          hint: 'Leading term is -4x³ (odd degree, negative lead) → Up on left, Down on right.',
          explain: 'Odd degree + negative lead rises left and falls right.'
        },
        {
          id: 'm4p1_5', tag: 'Maximum Turning Points',
          prompt: 'What is the maximum number of turning points for a polynomial of degree <span class="math">7</span>?',
          type: 'multi_input',
          fields: [{ key: 'tp', label: 'Max turning points', placeholder: '6', ans: 6 }],
          hint: 'Max turning points = degree - 1.',
          explain: '7 - 1 = 6 turning points.'
        },
        {
          id: 'm4p1_6', tag: 'Real Zeros from Graph',
          prompt: 'A cubic graph crosses the x-axis at <span class="math">-3</span>, <span class="math">0</span>, and <span class="math">2</span>. Enter its three real solutions.',
          type: 'multi_input',
          fields: [
            { key: 'r1', label: 'Smallest', placeholder: '-3', ans: -3 },
            { key: 'r2', label: 'Middle', placeholder: '0', ans: 0 },
            { key: 'r3', label: 'Largest', placeholder: '2', ans: 2 }
          ],
          hint: 'Real solutions are the x-coordinates of the x-intercepts.',
          explain: 'x = -3, 0, and 2.'
        }
      ],
      quiz: [
        {
          id: 'm4q1_1', multi: false, kind: 'mc',
          prompt: 'Describe the end behavior of <span class="math">f(x) = 5x<sup>2</sup> - 2x<sup>3</sup> + 4x - 1</span>.',
          options: [
            { id: 'A', html: 'Left: Up (&uarr;), Right: Down (&darr;)' },
            { id: 'B', html: 'Left: Down (&darr;), Right: Up (&uarr;)' },
            { id: 'C', html: 'Left: Up (&uarr;), Right: Up (&uarr;)' },
            { id: 'D', html: 'Left: Down (&darr;), Right: Down (&darr;)' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Put in standard order first: leading term is -2x³ (odd degree, negative lead), so left rises and right falls.',
            B: 'Down-left / Up-right is for a POSITIVE odd leading term (+x³); here -2x³ is negative.',
            C: 'You looked at the first written term 5x² instead of the highest-power term -2x³!',
            D: 'Even negative (-x²) falls on both ends; degree 3 goes in opposite directions.'
          },
          explain: 'Highest-degree term is -2x³ (odd, negative) → Left Up, Right Down.'
        },
        {
          id: 'm4q1_2', multi: false, kind: 'mc',
          prompt: 'Describe the end behavior of <span class="math">g(x) = -4x<sup>4</sup> + 6x - x<sup>2</sup> + 9</span>.',
          options: [
            { id: 'A', html: 'Left: Down (&darr;), Right: Down (&darr;)' },
            { id: 'B', html: 'Left: Up (&uarr;), Right: Up (&uarr;)' },
            { id: 'C', html: 'Left: Up (&uarr;), Right: Down (&darr;)' },
            { id: 'D', html: 'Left: Down (&darr;), Right: Up (&uarr;)' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Leading term is -4x⁴ (even degree, negative lead), so both ends go down.',
            B: 'Both ends up happens only when the leading coefficient is POSITIVE (+4x⁴).',
            C: 'Even-degree polynomials always go the SAME direction on both ends.',
            D: 'Opposite ends only occur for odd degrees.'
          },
          explain: 'Leading term -4x⁴ has even degree 4 and negative lead → both ends down.'
        },
        {
          id: 'm4q1_3', multi: false, kind: 'mc',
          prompt: 'Which polynomial below is a <strong>cubic trinomial</strong>?',
          options: [
            { id: 'A', html: '<span class="math">p(x) = 3x<sup>3</sup> - 5x + 2</span>' },
            { id: 'B', html: '<span class="math">q(x) = 3x<sup>2</sup> - 5x + 2</span>' },
            { id: 'C', html: '<span class="math">r(x) = 3x<sup>3</sup> - 5x</span>' },
            { id: 'D', html: '<span class="math">s(x) = 4x<sup>4</sup> - 2x<sup>3</sup> + x</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Degree 3 (cubic) and 3 terms (trinomial).',
            B: 'Degree 2 is a QUADRATIC trinomial, not cubic.',
            C: 'Degree 3 with 2 terms is a cubic BINOMIAL, not trinomial.',
            D: 'Highest exponent 4 makes this a QUARTIC trinomial.'
          },
          explain: '3x³ - 5x + 2 has degree 3 and 3 terms.'
        },
        {
          id: 'm4q1_4', multi: false, kind: 'mc',
          prompt: 'Classify <span class="math">m(x) = 9x<sup>4</sup> - 6</span>.',
          options: [
            { id: 'A', html: 'quartic binomial' },
            { id: 'B', html: 'quartic monomial' },
            { id: 'C', html: 'cubic binomial' },
            { id: 'D', html: 'quadratic binomial' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Degree 4 = quartic; 2 terms = binomial.',
            B: 'There are 2 terms (9x⁴ and -6), so it is a binomial, not monomial.',
            C: 'Degree 4 is quartic (cubic is degree 3).',
            D: 'Quadratic is degree 2, whereas degree 4 is quartic.'
          },
          explain: 'Degree 4 + 2 terms = quartic binomial.'
        },
        {
          id: 'm4q1_5', multi: false, kind: 'mc',
          prompt: 'What are the real solutions to the polynomial function <span class="math">f(x) = 0.25(x + 3)(x - 1)(x - 4)</span> graphed below?',
          svgPrompt: { kind: 'poly', coeffs: [0.25, -0.5, -2.75, 3], range: 5 },
          options: [
            { id: 'A', html: '<span class="math">x = -3, 1, and 4</span>' },
            { id: 'B', html: '<span class="math">x = -4, -1, and 3</span>' },
            { id: 'C', html: '<span class="math">x = 3</span>' },
            { id: 'D', html: '<span class="math">x = -2 and 2.8</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Real solutions are the x-intercepts where the curve crosses the x-axis: -3, 1, and 4.',
            B: 'You flipped the signs of the x-intercepts!',
            C: '(0, 3) is the y-intercept, not the x-intercept solutions.',
            D: 'Those are near the turning points (local max/min), not the x-intercepts!'
          },
          explain: 'The curve crosses the x-axis at x = -3, 1, and 4.'
        },
        {
          id: 'm4q1_6', multi: false, kind: 'mc',
          prompt: 'What is the maximum number of turning points possible for a polynomial function with <strong>degree 6</strong>?',
          options: [
            { id: 'A', html: '5' },
            { id: 'B', html: '6' },
            { id: 'C', html: '7' },
            { id: 'D', html: '4' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! A degree n polynomial has at most n - 1 turning points: 6 - 1 = 5.',
            B: '6 is the maximum number of ZEROS/roots, not turning points (turning points = n - 1).',
            C: 'Subtract 1 from degree (6 - 1 = 5), do not add 1.',
            D: '6 - 1 = 5, not 4.'
          },
          explain: 'Max turning points = n - 1 = 6 - 1 = 5.'
        },
        {
          id: 'm4q1_7', multi: false, kind: 'mc',
          prompt: 'Describe the end behavior of <span class="math">h(x) = 2x<sup>5</sup> - 8x<sup>3</sup> + x</span>.',
          options: [
            { id: 'A', html: 'Left: Down (&darr;), Right: Up (&uarr;)' },
            { id: 'B', html: 'Left: Up (&uarr;), Right: Down (&darr;)' },
            { id: 'C', html: 'Left: Up (&uarr;), Right: Up (&uarr;)' },
            { id: 'D', html: 'Left: Down (&darr;), Right: Down (&darr;)' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Odd degree (5) + positive leading coefficient (+2) → falls left, rises right.',
            B: 'Up-left / Down-right requires a NEGATIVE leading coefficient.',
            C: 'Same-direction ends happen only for EVEN degrees.',
            D: 'Same-direction ends happen only for EVEN degrees.'
          },
          explain: 'Odd degree + positive lead → Left Down, Right Up.'
        },
        {
          id: 'm4q1_8', multi: false, kind: 'mc',
          prompt: 'Which polynomial has degree 3 and leading coefficient -8?',
          options: [
            { id: 'A', html: '<span class="math">4x<sup>2</sup> - 8x<sup>3</sup> + 5</span>' },
            { id: 'B', html: '<span class="math">-8x + 3x<sup>2</sup> + 1</span>' },
            { id: 'C', html: '<span class="math">-8x<sup>4</sup> + 2x<sup>3</sup></span>' },
            { id: 'D', html: '<span class="math">3x<sup>3</sup> - 8</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Written in standard form, -8x³ + 4x² + 5 has degree 3 and leading coefficient -8.',
            B: 'Highest exponent here is 2 (quadratic), not 3.',
            C: 'Highest exponent here is 4 (degree 4), not 3.',
            D: 'Leading coefficient is +3, while -8 is the constant term.'
          },
          explain: '-8x³ is the highest-degree term in 4x² - 8x³ + 5.'
        },
        {
          id: 'm4q1_9', multi: false, kind: 'mc',
          prompt: 'If a polynomial graph has 4 turning points, what is the <strong>least possible degree</strong> it can have?',
          options: [
            { id: 'A', html: '5' },
            { id: 'B', html: '4' },
            { id: 'C', html: '3' },
            { id: 'D', html: '6' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Since turning points ≤ n - 1, 4 ≤ n - 1 means n ≥ 5.',
            B: 'A degree 4 polynomial can have at most 4 - 1 = 3 turning points.',
            C: 'A degree 3 polynomial can have at most 2 turning points.',
            D: 'Degree 6 works, but the LEAST possible degree for 4 turns is 5.'
          },
          explain: 'Minimum degree = turning points + 1 = 4 + 1 = 5.'
        },
        {
          id: 'm4q1_10', multi: false, kind: 'mc',
          prompt: 'Classify <span class="math">f(x) = -5x<sup>2</sup></span>.',
          options: [
            { id: 'A', html: 'quadratic monomial' },
            { id: 'B', html: 'quadratic binomial' },
            { id: 'C', html: 'linear monomial' },
            { id: 'D', html: 'quintic monomial' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Degree 2 = quadratic; 1 term = monomial.',
            B: 'There is only 1 term, so it is a monomial.',
            C: 'Exponent 2 is quadratic, not linear.',
            D: 'Quintic is degree 5, not coefficient -5!'
          },
          explain: 'Degree 2 and 1 term = quadratic monomial.'
        }
      ]
    },
    {
      id: 'sec2',
      title: '02 · Adding, Subtracting & Multiplying Polynomials',
      subtitle: 'Combine like terms, distribute minus signs, and multiply binomials/trinomials.',
      concepts: [
        { id: 'c2_addsub', label: '1. Add & Subtract', manipId: 'm4_polyops', qIds: ['m4p2_1', 'm4p2_2'] },
        { id: 'c2_mult', label: '2. Multiply Polynomials', manipId: 'm4_polymult', qIds: ['m4p2_3', 'm4p2_4', 'm4p2_5'] }
      ],
      practice: [
        {
          id: 'm4p2_1', tag: 'Add Unordered Polynomials',
          prompt: 'Simplify <span class="math">(4x<sup>3</sup> - 5x + 2x<sup>2</sup>) + (6x<sup>2</sup> - 3x + 7)</span>.',
          type: 'multi_input',
          fields: [
            { key: 'c3', label: 'x³ coeff', placeholder: '4', ans: 4 },
            { key: 'c2', label: 'x² coeff', placeholder: '8', ans: 8 },
            { key: 'c1', label: 'x coeff', placeholder: '-8', ans: -8 },
            { key: 'c0', label: 'constant', placeholder: '7', ans: 7 }
          ],
          hint: 'Match powers carefully: 4x³ + (2 + 6)x² + (-5 - 3)x + 7.',
          explain: '4x³ + 8x² - 8x + 7.'
        },
        {
          id: 'm4p2_2', tag: 'Subtract Polynomials',
          prompt: 'Simplify <span class="math">(5x<sup>3</sup> + 2x - 3) - (2x<sup>3</sup> + 4x<sup>2</sup> - 5x + 6)</span>.',
          type: 'multi_input',
          fields: [
            { key: 'c3', label: 'x³ coeff', placeholder: '3', ans: 3 },
            { key: 'c2', label: 'x² coeff', placeholder: '-4', ans: -4 },
            { key: 'c1', label: 'x coeff', placeholder: '7', ans: 7 },
            { key: 'c0', label: 'constant', placeholder: '-9', ans: -9 }
          ],
          hint: 'Flip every sign in the second group: -2x³ - 4x² + 5x - 6.',
          explain: '3x³ - 4x² + 7x - 9.'
        },
        {
          id: 'm4p2_3', tag: 'Monomial × Binomial',
          prompt: 'Simplify <span class="math">7x<sup>3</sup>(3x - 4)</span>.',
          type: 'multi_input',
          fields: [
            { key: 'c4', label: 'x⁴ coeff', placeholder: '21', ans: 21 },
            { key: 'c3', label: 'x³ coeff', placeholder: '-28', ans: -28 }
          ],
          hint: '7x³ · 3x = 21x⁴ and 7x³ · (-4) = -28x³.',
          explain: '21x⁴ - 28x³.'
        },
        {
          id: 'm4p2_4', tag: 'Binomial × Trinomial',
          prompt: 'Multiply <span class="math">(x + 2)(x<sup>2</sup> - 3x + 4)</span>.',
          type: 'multi_input',
          fields: [
            { key: 'c3', label: 'x³ coeff', placeholder: '1', ans: 1 },
            { key: 'c2', label: 'x² coeff', placeholder: '-1', ans: -1 },
            { key: 'c1', label: 'x coeff', placeholder: '-2', ans: -2 },
            { key: 'c0', label: 'constant', placeholder: '8', ans: 8 }
          ],
          hint: 'x³ - 3x² + 4x + 2x² - 6x + 8 → combine like terms.',
          explain: 'x³ - x² - 2x + 8.'
        },
        {
          id: 'm4p2_5', tag: 'Trinomial × Trinomial',
          prompt: 'Multiply <span class="math">(x<sup>2</sup> + 2x - 1)(x<sup>2</sup> - 2x + 3)</span>.',
          type: 'multi_input',
          fields: [
            { key: 'c4', label: 'x⁴ coeff', placeholder: '1', ans: 1 },
            { key: 'c3', label: 'x³ coeff', placeholder: '0', ans: 0 },
            { key: 'c2', label: 'x² coeff', placeholder: '-2', ans: -2 },
            { key: 'c1', label: 'x coeff', placeholder: '8', ans: 8 },
            { key: 'c0', label: 'constant', placeholder: '-3', ans: -3 }
          ],
          hint: 'x⁴ - 2x³ + 3x² + 2x³ - 4x² + 6x - x² + 2x - 3 → x⁴ - 2x² + 8x - 3.',
          explain: 'x⁴ - 2x² + 8x - 3 (the x³ terms cancel out!).'
        }
      ],
      quiz: [
        {
          id: 'm4q2_1', multi: false, kind: 'mc',
          prompt: 'Simplify <span class="math">(5x<sup>3</sup> - 3x + 2x<sup>2</sup>) + (8x<sup>2</sup> - 4x + 6)</span>.',
          options: [
            { id: 'A', html: '<span class="math">5x<sup>3</sup> + 10x<sup>2</sup> - 7x + 6</span>' },
            { id: 'B', html: '<span class="math">13x<sup>5</sup> - 7x<sup>2</sup> + 6</span>' },
            { id: 'C', html: '<span class="math">5x<sup>3</sup> + 5x<sup>2</sup> - 7x + 6</span>' },
            { id: 'D', html: '<span class="math">5x<sup>3</sup> + 10x<sup>2</sup> + x + 6</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! 5x³ + (2 + 8)x² + (-3 - 4)x + 6 = 5x³ + 10x² - 7x + 6.',
            B: 'Do not add exponents or combine unlike terms (5x³ and 8x² are not like terms).',
            C: 'Notice 2x² is written AFTER -3x in the first group; combine 2x² + 8x² = 10x², not -3x + 8x².',
            D: 'Sign error on x: -3x + (-4x) = -7x, not +x.'
          },
          explain: 'Combine matching powers: 5x³ + 10x² - 7x + 6.'
        },
        {
          id: 'm4q2_2', multi: false, kind: 'mc',
          prompt: 'Simplify <span class="math">(4x<sup>3</sup> + 2x - 5) - (x<sup>3</sup> + 3x<sup>2</sup> - 6x + 2)</span>.',
          options: [
            { id: 'A', html: '<span class="math">3x<sup>3</sup> - 3x<sup>2</sup> + 8x - 7</span>' },
            { id: 'B', html: '<span class="math">3x<sup>3</sup> + 3x<sup>2</sup> - 4x - 3</span>' },
            { id: 'C', html: '<span class="math">5x<sup>3</sup> + 3x<sup>2</sup> - 4x - 3</span>' },
            { id: 'D', html: '<span class="math">3x<sup>3</sup> - 3x<sup>2</sup> - 4x - 7</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Distributing the minus gives -x³ - 3x² + 6x - 2 → 3x³ - 3x² + 8x - 7.',
            B: 'You subtracted only x³ and forgot to flip the signs on +3x², -6x, and +2!',
            C: 'You added instead of subtracting.',
            D: 'Sign error on -(-6x): subtracting -6x gives +6x, so 2x + 6x = 8x.'
          },
          explain: 'Distribute minus to all 4 terms: 3x³ - 3x² + 8x - 7.'
        },
        {
          id: 'm4q2_3', multi: false, kind: 'mc',
          prompt: 'Simplify <span class="math">(x + 2)(x<sup>2</sup> - 4x + 5)</span>.',
          options: [
            { id: 'A', html: '<span class="math">x<sup>3</sup> - 2x<sup>2</sup> - 3x + 10</span>' },
            { id: 'B', html: '<span class="math">x<sup>3</sup> - 4x + 10</span>' },
            { id: 'C', html: '<span class="math">x<sup>3</sup> + 2x<sup>2</sup> - 3x + 10</span>' },
            { id: 'D', html: '<span class="math">x<sup>3</sup> - 2x<sup>2</sup> + 13x + 10</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! x³ - 4x² + 5x + 2x² - 8x + 10 = x³ - 2x² - 3x + 10.',
            B: 'You multiplied only the first and last terms instead of distributing every term.',
            C: 'Combine -4x² + 2x² = -2x², not +2x².',
            D: 'Check 5x + 2(-4x) = 5x - 8x = -3x, not +13x.'
          },
          explain: 'x³ - 4x² + 5x + 2x² - 8x + 10 = x³ - 2x² - 3x + 10.'
        },
        {
          id: 'm4q2_4', multi: false, kind: 'mc',
          prompt: 'Simplify <span class="math">(x<sup>2</sup> + 2x + 1)(x<sup>2</sup> - 2x - 3)</span>.',
          options: [
            { id: 'A', html: '<span class="math">x<sup>4</sup> - 6x<sup>2</sup> - 8x - 3</span>' },
            { id: 'B', html: '<span class="math">x<sup>4</sup> - 2x<sup>2</sup> - 3</span>' },
            { id: 'C', html: '<span class="math">x<sup>4</sup> + 4x<sup>3</sup> - 6x<sup>2</sup> - 8x - 3</span>' },
            { id: 'D', html: '<span class="math">x<sup>4</sup> - 6x<sup>2</sup> + 4x - 3</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! x⁴ - 2x³ - 3x² + 2x³ - 4x² - 6x + x² - 2x - 3 = x⁴ - 6x² - 8x - 3.',
            B: 'You multiplied only corresponding vertical terms—use a 3×3 area box to get all 9 products!',
            C: 'Notice -2x³ + 2x³ = 0 (they cancel out instead of adding to 4x³).',
            D: 'Check the x terms: -6x - 2x = -8x, not +4x.'
          },
          explain: 'x⁴ - 6x² - 8x - 3.'
        },
        {
          id: 'm4q2_5', multi: false, kind: 'mc',
          prompt: 'Simplify <span class="math">9x<sup>3</sup>(3x - 5)</span>.',
          options: [
            { id: 'A', html: '<span class="math">27x<sup>4</sup> - 45x<sup>3</sup></span>' },
            { id: 'B', html: '<span class="math">27x<sup>3</sup> - 45x<sup>3</sup></span>' },
            { id: 'C', html: '<span class="math">27x<sup>4</sup> - 5</span>' },
            { id: 'D', html: '<span class="math">12x<sup>4</sup> - 45x<sup>3</sup></span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! 9x³ · 3x = 27x⁴ and 9x³ · (-5) = -45x³.',
            B: 'Add exponents when multiplying x³ · x¹ = x⁴, not x³.',
            C: 'Distribute 9x³ to -5 as well (-45x³, not -5).',
            D: 'Multiply coefficients (9·3 = 27), don’t add them (9+3 = 12).'
          },
          explain: '9x³(3x - 5) = 27x⁴ - 45x³.'
        },
        {
          id: 'm4q2_6', multi: false, kind: 'mc',
          prompt: 'Simplify <span class="math">(3x<sup>2</sup> - 4x + 7) - (5x<sup>2</sup> - 4x - 2)</span>.',
          options: [
            { id: 'A', html: '<span class="math">-2x<sup>2</sup> + 9</span>' },
            { id: 'B', html: '<span class="math">-2x<sup>2</sup> - 8x + 5</span>' },
            { id: 'C', html: '<span class="math">8x<sup>2</sup> - 8x + 5</span>' },
            { id: 'D', html: '<span class="math">-2x<sup>2</sup> + 5</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! (3 - 5)x² + (-4 + 4)x + (7 + 2) = -2x² + 9.',
            B: 'Distribute minus to BOTH -4x and -2: -(-4x) = +4x and -(-2) = +2.',
            C: 'You added instead of subtracting.',
            D: '7 - (-2) = 7 + 2 = 9, not 5.'
          },
          explain: '3x² - 4x + 7 - 5x² + 4x + 2 = -2x² + 9.'
        },
        {
          id: 'm4q2_7', multi: false, kind: 'mc',
          prompt: 'Find the product <span class="math">(2x - 3)(3x<sup>2</sup> + x - 2)</span>.',
          options: [
            { id: 'A', html: '<span class="math">6x<sup>3</sup> - 7x<sup>2</sup> - 7x + 6</span>' },
            { id: 'B', html: '<span class="math">6x<sup>3</sup> - 11x<sup>2</sup> - 7x + 6</span>' },
            { id: 'C', html: '<span class="math">6x<sup>3</sup> - 7x<sup>2</sup> - x + 6</span>' },
            { id: 'D', html: '<span class="math">6x<sup>3</sup> - 7x<sup>2</sup> - 7x - 6</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! 6x³ + 2x² - 4x - 9x² - 3x + 6 = 6x³ - 7x² - 7x + 6.',
            B: 'Check x² terms: 2x² - 9x² = -7x², not -11x².',
            C: 'Check x terms: -4x - 3x = -7x, not -x.',
            D: '(-3)(-2) = +6, not -6.'
          },
          explain: '6x³ - 7x² - 7x + 6.'
        },
        {
          id: 'm4q2_8', multi: false, kind: 'mc',
          prompt: 'Multiply <span class="math">(2x + 5)<sup>2</sup></span>.',
          options: [
            { id: 'A', html: '<span class="math">4x<sup>2</sup> + 20x + 25</span>' },
            { id: 'B', html: '<span class="math">4x<sup>2</sup> + 25</span>' },
            { id: 'C', html: '<span class="math">4x<sup>2</sup> + 10x + 25</span>' },
            { id: 'D', html: '<span class="math">2x<sup>2</sup> + 20x + 25</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! (2x + 5)(2x + 5) = 4x² + 10x + 10x + 25 = 4x² + 20x + 25.',
            B: 'Do not forget the middle 20x term from 2(2x)(5)!',
            C: 'The middle term is 10x + 10x = 20x, not 10x.',
            D: 'Square 2 as well: (2x)² = 4x², not 2x².'
          },
          explain: '4x² + 20x + 25.'
        },
        {
          id: 'm4q2_9', multi: false, kind: 'mc',
          prompt: 'Simplify <span class="math">-4x<sup>2</sup>(2x<sup>2</sup> - 3x + 1)</span>.',
          options: [
            { id: 'A', html: '<span class="math">-8x<sup>4</sup> + 12x<sup>3</sup> - 4x<sup>2</sup></span>' },
            { id: 'B', html: '<span class="math">-8x<sup>4</sup> - 12x<sup>3</sup> - 4x<sup>2</sup></span>' },
            { id: 'C', html: '<span class="math">-8x<sup>4</sup> + 12x<sup>3</sup> + 1</span>' },
            { id: 'D', html: '<span class="math">-8x<sup>2</sup> + 12x<sup>3</sup> - 4x<sup>2</sup></span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Multiply coefficients and add exponents: -8x⁴ + 12x³ - 4x².',
            B: 'Sign error on (-4x²)(-3x): negative times negative is +12x³!',
            C: 'Multiply -4x² by +1 too (-4x²).',
            D: 'x² · x² = x⁴, not x².'
          },
          explain: '-8x⁴ + 12x³ - 4x².'
        },
        {
          id: 'm4q2_10', multi: false, kind: 'mc',
          prompt: 'What is the coefficient of <span class="math">x<sup>2</sup></span> in <span class="math">(x<sup>2</sup> - 3x + 4) + (2x<sup>3</sup> - x<sup>2</sup> + 5x)</span>?',
          options: [
            { id: 'A', html: '0' },
            { id: 'B', html: '2' },
            { id: 'C', html: '-1' },
            { id: 'D', html: '1' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! 1x² + (-1x²) = 0x², so the x² coefficient is 0.',
            B: '2 is the coefficient of x³, not x².',
            C: 'Combine BOTH x² terms: +1x² - 1x² = 0.',
            D: 'Combine +1x² with -1x² from the second polynomial.'
          },
          explain: 'x² - x² = 0x².'
        }
      ]
    },
    {
      id: 'sec3',
      title: '03 · Polynomial Division (Synthetic & Long)',
      subtitle: 'Divide polynomials using synthetic division with 0-placeholders and long division.',
      concepts: [
        { id: 'c3_syn', label: '1. Synthetic Division', manipId: 'm4_synth', qIds: ['m4p3_1', 'm4p3_2', 'm4p3_3'] },
        { id: 'c3_long', label: '2. Long Division (Quadratic Divisor)', manipId: 'm4_longdiv', qIds: ['m4p3_4', 'm4p3_5'] }
      ],
      practice: [
        {
          id: 'm4p3_1', tag: 'Synthetic Division (Zero Remainder)',
          prompt: 'Divide <span class="math">(x<sup>3</sup> - 4x<sup>2</sup> + x + 6) / (x - 2)</span> using synthetic division.',
          type: 'multi_input',
          fields: [
            { key: 'c2', label: 'x² coeff', placeholder: '1', ans: 1 },
            { key: 'c1', label: 'x coeff', placeholder: '-2', ans: -2 },
            { key: 'c0', label: 'constant', placeholder: '-3', ans: -3 },
            { key: 'rem', label: 'Remainder', placeholder: '0', ans: 0 }
          ],
          hint: 'Use root +2 on [1, -4, 1, 6]: bring down 1, ×2=2 (-2), ×2=-4 (-3), ×2=-6 (0).',
          explain: 'Quotient is x² - 2x - 3 with remainder 0.'
        },
        {
          id: 'm4p3_2', tag: 'Missing Term Placeholder (0x)',
          prompt: 'Divide <span class="math">(2x<sup>3</sup> - 3x<sup>2</sup> + 5) / (x - 2)</span>. Don’t forget the <span class="math">0x</span> placeholder!',
          type: 'multi_input',
          fields: [
            { key: 'c2', label: 'x² coeff', placeholder: '2', ans: 2 },
            { key: 'c1', label: 'x coeff', placeholder: '1', ans: 1 },
            { key: 'c0', label: 'constant', placeholder: '2', ans: 2 },
            { key: 'rem', label: 'Remainder', placeholder: '9', ans: 9 }
          ],
          hint: 'Coefficients are [2, -3, 0, 5] with root +2: 2, 1, 2, remainder 9.',
          explain: '2x² + x + 2 + 9/(x - 2).'
        },
        {
          id: 'm4p3_3', tag: 'Divisor (x + k) Sign Flip',
          prompt: 'What number goes in the synthetic division box when dividing by <span class="math">(x + 3)</span>?',
          type: 'multi_input',
          fields: [{ key: 'root', label: 'Box value', placeholder: '-3', ans: -3 }],
          hint: 'Set divisor equal to 0: x + 3 = 0 → x = -3.',
          explain: 'Synthetic division uses the zero of (x + 3), which is -3.'
        },
        {
          id: 'm4p3_4', tag: 'Long Division by Quadratic',
          prompt: 'Divide <span class="math">(x<sup>3</sup> + 4x<sup>2</sup> + x - 4) / (x<sup>2</sup> + x - 2)</span>.',
          type: 'multi_input',
          fields: [
            { key: 'q1', label: 'Quotient x coeff', placeholder: '1', ans: 1 },
            { key: 'q0', label: 'Quotient constant', placeholder: '3', ans: 3 },
            { key: 'rem', label: 'Remainder', kind: 'select', options: ['', '2', '-2', '0', '4x + 2'], ans: '2' }
          ],
          hint: 'Subtract x(x²+x-2) = x³+x²-2x → 3x²+3x-4. Subtract 3(x²+x-2) = 3x²+3x-6 → remainder +2!',
          explain: 'x + 3 + 2/(x² + x - 2).'
        },
        {
          id: 'm4p3_5', tag: 'Check Quotient Remainder Form',
          prompt: 'Write the remainder of <span class="math">(x<sup>3</sup> + 2x<sup>2</sup> - 5x - 6) / (x<sup>2</sup> - x - 2)</span>.',
          type: 'multi_input',
          fields: [
            { key: 'q0', label: 'Quotient is x + ___', placeholder: '3', ans: 3 },
            { key: 'rem', label: 'Remainder (mx + b)', kind: 'select', options: ['', '0', '2x', '-2x', '6'], ans: '0' }
          ],
          hint: '(x + 3)(x² - x - 2) = x³ + 2x² - 5x - 6 exactly!',
          explain: 'Quotient is x + 3 with remainder 0.'
        }
      ],
      quiz: [
        {
          id: 'm4q3_1', multi: false, kind: 'mc',
          prompt: 'Divide <span class="math">(x<sup>3</sup> - 3x<sup>2</sup> - 6x + 8) / (x - 1)</span>.',
          options: [
            { id: 'A', html: '<span class="math">x<sup>2</sup> - 2x - 8</span>' },
            { id: 'B', html: '<span class="math">x<sup>2</sup> - 4x - 2 + [10/(x - 1)]</span>' },
            { id: 'C', html: '<span class="math">x<sup>2</sup> - 2x + 8</span>' },
            { id: 'D', html: '<span class="math">x<sup>2</sup> - 2x - 4</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Synthetic division with +1 on [1, -3, -6, 8] gives [1, -2, -8, 0] → x² - 2x - 8.',
            B: 'Sign error on the divisor root: for (x - 1), use +1 in the box, NOT -1!',
            C: 'Sign error on the constant: -6 + (-2) = -8, not +8.',
            D: 'Check the multiplication step: (-2)(1) = -2, and -6 + (-2) = -8.'
          },
          explain: 'Synthetic division with +1 gives x² - 2x - 8 (remainder 0).'
        },
        {
          id: 'm4q3_2', multi: false, kind: 'mc',
          prompt: 'Divide <span class="math">(2x<sup>3</sup> - x<sup>2</sup> + 7) / (x - 1)</span>.',
          options: [
            { id: 'A', html: '<span class="math">2x<sup>2</sup> + x + 1 + [8/(x - 1)]</span>' },
            { id: 'B', html: '<span class="math">2x<sup>2</sup> + x + [8/(x - 1)]</span>' },
            { id: 'C', html: '<span class="math">2x<sup>2</sup> + x + 1 + [-8/(x - 1)]</span>' },
            { id: 'D', html: '<span class="math">2x<sup>2</sup> - 3x + [10/(x - 1)]</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Don’t forget the 0x placeholder: [2, -1, 0, 7] with +1 gives [2, 1, 1 | 8] → 2x² + x + 1 + 8/(x - 1).',
            B: 'You forgot the 0 placeholder for the missing x term!',
            C: 'Remainder is 7 + 1 = +8, not -8.',
            D: 'Use +1 (not -1) for (x - 1) and include the 0x placeholder.'
          },
          explain: 'Using [2, -1, 0, 7] with root +1 yields 2x² + x + 1 + 8/(x - 1).'
        },
        {
          id: 'm4q3_3', multi: false, kind: 'mc',
          prompt: 'Divide <span class="math">(x<sup>3</sup> + 3x<sup>2</sup> - 2x - 4) / (x<sup>2</sup> + x - 2)</span>.',
          options: [
            { id: 'A', html: '<span class="math">x + 2 + [-2x/(x<sup>2</sup> + x - 2)]</span>' },
            { id: 'B', html: '<span class="math">x + 2</span>' },
            { id: 'C', html: '<span class="math">x + 2 + [2x/(x<sup>2</sup> + x - 2)]</span>' },
            { id: 'D', html: '<span class="math">x + 2 + [-4/(x<sup>2</sup> + x - 2)]</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! x(x²+x-2) = x³+x²-2x, leaving 2x²+0x-4; 2(x²+x-2) = 2x²+2x-4; subtracting gives remainder 0x - 2x = -2x!',
            B: 'There is a nonzero remainder: subtracting +2x from 0x leaves -2x.',
            C: 'Sign error subtracting in the final step: 0x - (+2x) = -2x, not +2x.',
            D: 'Notice -4 - (-4) = 0 (constants cancel), while 0x - 2x = -2x.'
          },
          explain: '(x + 2)(x² + x - 2) = x³ + 3x² - 4, so remainder is -2x.'
        },
        {
          id: 'm4q3_4', multi: false, kind: 'mc',
          prompt: 'Divide <span class="math">(4x<sup>3</sup> - 5x + 3) / (x + 2)</span>.',
          options: [
            { id: 'A', html: '<span class="math">4x<sup>2</sup> - 8x + 11 + [-19/(x + 2)]</span>' },
            { id: 'B', html: '<span class="math">4x<sup>2</sup> + 8x + 11 + [25/(x + 2)]</span>' },
            { id: 'C', html: '<span class="math">4x<sup>2</sup> - 13x + [29/(x + 2)]</span>' },
            { id: 'D', html: '<span class="math">4x<sup>2</sup> - 8x + 11 + [19/(x + 2)]</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! With 0x² placeholder [4, 0, -5, 3] and root -2: [4, -8, 11 | -19].',
            B: 'For (x + 2), put -2 (not +2) in the synthetic division box!',
            C: 'You forgot the 0x² placeholder between 4x³ and -5x.',
            D: 'Remainder sign error: 3 + (-22) = -19, not +19.'
          },
          explain: 'Coefficients [4, 0, -5, 3] with root -2 give 4x² - 8x + 11 - 19/(x + 2).'
        },
        {
          id: 'm4q3_5', multi: false, kind: 'mc',
          prompt: 'Divide <span class="math">(x<sup>3</sup> + 5x<sup>2</sup> + 6x) / (x + 3)</span>.',
          options: [
            { id: 'A', html: '<span class="math">x<sup>2</sup> + 2x</span>' },
            { id: 'B', html: '<span class="math">x<sup>2</sup> + 2x + 6</span>' },
            { id: 'C', html: '<span class="math">x<sup>2</sup> + 8x + 30</span>' },
            { id: 'D', html: '<span class="math">x<sup>2</sup> + 2</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Include 0 constant: [1, 5, 6, 0] with -3 gives [1, 2, 0 | 0] → x² + 2x.',
            B: 'Notice 2(-3) + 6 = 0, so the constant term is 0, not 6.',
            C: 'Use -3 (not +3) for (x + 3).',
            D: '2 is the coefficient of x, not the constant term.'
          },
          explain: 'x(x + 2)(x + 3) / (x + 3) = x² + 2x.'
        },
        {
          id: 'm4q3_6', multi: false, kind: 'mc',
          prompt: 'What is the remainder when <span class="math">2x<sup>3</sup> - 5x<sup>2</sup> + 4x - 1</span> is divided by <span class="math">(x - 2)</span>?',
          options: [
            { id: 'A', html: '3' },
            { id: 'B', html: '-3' },
            { id: 'C', html: '-45' },
            { id: 'D', html: '1' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! By Remainder Theorem / synthetic division with +2: 2(8) - 5(4) + 4(2) - 1 = 16 - 20 + 8 - 1 = 3.',
            B: 'Sign error adding -1 + 4 = +3, not -3.',
            C: 'Use +2 (not -2) for divisor (x - 2).',
            D: 'Recheck 16 - 20 + 8 - 1 = 3.'
          },
          explain: 'f(2) = 16 - 20 + 8 - 1 = 3.'
        },
        {
          id: 'm4q3_7', multi: false, kind: 'mc',
          prompt: 'Divide <span class="math">(x<sup>3</sup> - x<sup>2</sup> - 4x + 4) / (x<sup>2</sup> - 4)</span>.',
          options: [
            { id: 'A', html: '<span class="math">x - 1</span>' },
            { id: 'B', html: '<span class="math">x + 1</span>' },
            { id: 'C', html: '<span class="math">x - 1 + [8/(x<sup>2</sup> - 4)]</span>' },
            { id: 'D', html: '<span class="math">x - 1 + [-8x/(x<sup>2</sup> - 4)]</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! (x - 1)(x² - 4) = x³ - x² - 4x + 4 with remainder 0!',
            B: 'Sign error: subtracting (-1)x² requires -1, not +1.',
            C: 'Subtracting +4 from +4 gives remainder 0, not 8.',
            D: 'Subtracting -4x from -4x gives 0x, not -8x.'
          },
          explain: 'Quotient is x - 1 with remainder 0.'
        },
        {
          id: 'm4q3_8', multi: false, kind: 'mc',
          prompt: 'When setting up synthetic division for <span class="math">(5x<sup>4</sup> - 2x<sup>2</sup> + 8) / (x + 1)</span>, what row of dividend coefficients do you write?',
          options: [
            { id: 'A', html: '5, 0, -2, 0, 8' },
            { id: 'B', html: '5, -2, 8' },
            { id: 'C', html: '5, 0, -2, 8' },
            { id: 'D', html: '5, -2, 0, 8' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Both x³ and x terms are missing, so include 0 placeholders for BOTH: 5x⁴ + 0x³ - 2x² + 0x + 8.',
            B: 'You skipped both missing powers x³ and x!',
            C: 'You remembered 0x³ but forgot 0x.',
            D: 'You remembered 0x but forgot 0x³.'
          },
          explain: 'Include a 0 for every missing power: 5, 0, -2, 0, 8.'
        },
        {
          id: 'm4q3_9', multi: false, kind: 'mc',
          prompt: 'Divide <span class="math">(2x<sup>3</sup> + 7x<sup>2</sup> + 2x - 3) / (x + 3)</span>.',
          options: [
            { id: 'A', html: '<span class="math">2x<sup>2</sup> + x - 1</span>' },
            { id: 'B', html: '<span class="math">2x<sup>2</sup> + 13x + 41 + [120/(x + 3)]</span>' },
            { id: 'C', html: '<span class="math">2x<sup>2</sup> - x - 1</span>' },
            { id: 'D', html: '<span class="math">2x<sup>2</sup> + x + 1</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! Synthetic division with -3 on [2, 7, 2, -3] gives [2, 1, -1 | 0] → 2x² + x - 1.',
            B: 'Use -3 (not +3) for divisor (x + 3).',
            C: '7 + (-6) = +1, not -1.',
            D: '2 + (-3) = -1, not +1.'
          },
          explain: 'Synthetic division with -3 yields 2x² + x - 1.'
        },
        {
          id: 'm4q3_10', multi: false, kind: 'mc',
          prompt: 'If <span class="math">(x<sup>3</sup> - 5x<sup>2</sup> + 8x - 6) / (x - 3)</span> leaves remainder <span class="math">0</span>, what is the quotient?',
          options: [
            { id: 'A', html: '<span class="math">x<sup>2</sup> - 2x + 2</span>' },
            { id: 'B', html: '<span class="math">x<sup>2</sup> - 8x + 32</span>' },
            { id: 'C', html: '<span class="math">x<sup>2</sup> - 2x - 2</span>' },
            { id: 'D', html: '<span class="math">x<sup>2</sup> + 2x + 2</span>' }
          ],
          ans: ['A'],
          optionFeedback: {
            A: 'Correct! [1, -5, 8, -6] with +3 gives [1, -2, 2 | 0] → x² - 2x + 2.',
            B: 'Use +3 (not -3) for divisor (x - 3).',
            C: '8 + (-6) = +2, not -2.',
            D: '-5 + 3 = -2, not +2.'
          },
          explain: '(x - 3)(x² - 2x + 2) = x³ - 5x² + 8x - 6.'
        }
      ]
    }
  ],

  // Diagnostic Test: 14 questions matching Mod 4 Blueprint
  diagnostic: [
    {
      num: 1, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'Describe the end behavior of <span class="math">f(x) = 3x<sup>2</sup> + 2x<sup>3</sup> - 5 + x</span>.',
      options: [
        { id: 'A', html: 'Left: Down (&darr;), Right: Up (&uarr;)' },
        { id: 'B', html: 'Left: Up (&uarr;), Right: Down (&darr;)' },
        { id: 'C', html: 'Left: Up (&uarr;), Right: Up (&uarr;)' },
        { id: 'D', html: 'Left: Down (&darr;), Right: Down (&darr;)' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Highest degree term is +2x³ (odd degree, positive lead) → falls left, rises right.',
        B: 'Up-left / Down-right is for a negative leading coefficient.',
        C: 'Look at 2x³ (not 3x²)—degree 3 goes in opposite directions.',
        D: 'Both down requires an even degree with negative lead.'
      },
      explain: 'Leading term +2x³ gives Left Down, Right Up.'
    },
    {
      num: 2, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'Describe the end behavior of <span class="math">g(x) = 5x<sup>4</sup> - 3x + 2x<sup>2</sup> - 7</span>.',
      options: [
        { id: 'A', html: 'Left: Up (&uarr;), Right: Up (&uarr;)' },
        { id: 'B', html: 'Left: Down (&darr;), Right: Down (&darr;)' },
        { id: 'C', html: 'Left: Down (&darr;), Right: Up (&uarr;)' },
        { id: 'D', html: 'Left: Up (&uarr;), Right: Down (&darr;)' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Leading term +5x⁴ has even degree 4 and positive coefficient, so both ends go up.',
        B: 'Both down happens only when the leading coefficient is negative.',
        C: 'Opposite ends happen only for odd degrees.',
        D: 'Opposite ends happen only for odd degrees.'
      },
      explain: 'Even degree 4 + positive lead +5 → both ends up.'
    },
    {
      num: 3, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'Which polynomial below is a <strong>cubic binomial</strong>?',
      options: [
        { id: 'A', html: '<span class="math">4x<sup>3</sup> - 9x</span>' },
        { id: 'B', html: '<span class="math">4x<sup>2</sup> - 9x + 1</span>' },
        { id: 'C', html: '<span class="math">4x<sup>3</sup></span>' },
        { id: 'D', html: '<span class="math">4x<sup>3</sup> - 9x + 1</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Degree 3 (cubic) and 2 terms (binomial).',
        B: 'Degree 2 with 3 terms is a quadratic trinomial.',
        C: '1 term is a cubic monomial.',
        D: '3 terms is a cubic trinomial.'
      },
      explain: '4x³ - 9x has degree 3 and 2 terms.'
    },
    {
      num: 4, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'Classify <span class="math">m(x) = -6x<sup>2</sup> + 4x - 9</span>.',
      options: [
        { id: 'A', html: 'quadratic trinomial' },
        { id: 'B', html: 'cubic trinomial' },
        { id: 'C', html: 'quadratic binomial' },
        { id: 'D', html: 'linear trinomial' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Degree 2 = quadratic; 3 terms = trinomial.',
        B: 'Cubic means degree 3, whereas highest power here is 2.',
        C: 'There are 3 terms, so it is a trinomial.',
        D: 'Linear is degree 1.'
      },
      explain: 'Degree 2 and 3 terms = quadratic trinomial.'
    },
    {
      num: 5, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'Simplify <span class="math">(4x<sup>3</sup> - 5x + 2x<sup>2</sup>) + (9x<sup>2</sup> - 2x + 1)</span>.',
      options: [
        { id: 'A', html: '<span class="math">4x<sup>3</sup> + 11x<sup>2</sup> - 7x + 1</span>' },
        { id: 'B', html: '<span class="math">4x<sup>3</sup> + 4x<sup>2</sup> - 7x + 1</span>' },
        { id: 'C', html: '<span class="math">13x<sup>5</sup> - 7x + 1</span>' },
        { id: 'D', html: '<span class="math">4x<sup>3</sup> + 11x<sup>2</sup> - 3x + 1</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! 4x³ + (2 + 9)x² + (-5 - 2)x + 1.',
        B: 'Watch term order: combine 2x² + 9x² = 11x², not -5x + 9x².',
        C: 'Never add exponents or combine unlike powers when adding.',
        D: '-5x + (-2x) = -7x, not -3x.'
      },
      explain: '4x³ + 11x² - 7x + 1.'
    },
    {
      num: 6, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'Simplify <span class="math">(3x<sup>3</sup> + 4x - 2) - (x<sup>3</sup> + 5x<sup>2</sup> - 3x + 7)</span>.',
      options: [
        { id: 'A', html: '<span class="math">2x<sup>3</sup> - 5x<sup>2</sup> + 7x - 9</span>' },
        { id: 'B', html: '<span class="math">2x<sup>3</sup> + 5x<sup>2</sup> + x + 5</span>' },
        { id: 'C', html: '<span class="math">4x<sup>3</sup> + 5x<sup>2</sup> + x + 5</span>' },
        { id: 'D', html: '<span class="math">2x<sup>3</sup> - 5x<sup>2</sup> + x - 9</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Distribute minus: -x³ - 5x² + 3x - 7 → 2x³ - 5x² + 7x - 9.',
        B: 'Distribute the negative sign to ALL four terms in the second parentheses!',
        C: 'You added instead of subtracting.',
        D: 'Subtracting -3x gives +3x: 4x + 3x = 7x, not +x.'
      },
      explain: '2x³ - 5x² + 7x - 9.'
    },
    {
      num: 7, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'Simplify <span class="math">(x + 3)(x<sup>2</sup> - 2x + 5)</span>.',
      options: [
        { id: 'A', html: '<span class="math">x<sup>3</sup> + x<sup>2</sup> - x + 15</span>' },
        { id: 'B', html: '<span class="math">x<sup>3</sup> - 2x + 15</span>' },
        { id: 'C', html: '<span class="math">x<sup>3</sup> - 5x<sup>2</sup> - x + 15</span>' },
        { id: 'D', html: '<span class="math">x<sup>3</sup> + x<sup>2</sup> + 11x + 15</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! x³ - 2x² + 5x + 3x² - 6x + 15 = x³ + x² - x + 15.',
        B: 'Distribute both x and 3 across all three terms of the trinomial.',
        C: '-2x² + 3x² = +1x², not -5x².',
        D: '5x - 6x = -x, not +11x.'
      },
      explain: 'x³ + x² - x + 15.'
    },
    {
      num: 8, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'Simplify <span class="math">(x<sup>2</sup> + 3x + 2)(x<sup>2</sup> - x - 1)</span>.',
      options: [
        { id: 'A', html: '<span class="math">x<sup>4</sup> + 2x<sup>3</sup> - 2x<sup>2</sup> - 5x - 2</span>' },
        { id: 'B', html: '<span class="math">x<sup>4</sup> - 3x<sup>2</sup> - 2</span>' },
        { id: 'C', html: '<span class="math">x<sup>4</sup> + 2x<sup>3</sup> + 4x<sup>2</sup> - 5x - 2</span>' },
        { id: 'D', html: '<span class="math">x<sup>4</sup> + 2x<sup>3</sup> - 2x<sup>2</sup> - x - 2</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! x⁴ + (3 - 1)x³ + (-1 - 3 + 2)x² + (-3 - 2)x - 2 = x⁴ + 2x³ - 2x² - 5x - 2.',
        B: 'Multiply all 9 pairs in a 3×3 box, not just vertical pairs.',
        C: 'x² terms: -x² - 3x² + 2x² = -2x², not +4x².',
        D: 'x terms: -3x - 2x = -5x, not -x.'
      },
      explain: 'x⁴ + 2x³ - 2x² - 5x - 2.'
    },
    {
      num: 9, section: 'sec2', multi: false, kind: 'mc',
      prompt: 'Simplify <span class="math">8x<sup>3</sup>(3x - 2)</span>.',
      options: [
        { id: 'A', html: '<span class="math">24x<sup>4</sup> - 16x<sup>3</sup></span>' },
        { id: 'B', html: '<span class="math">24x<sup>3</sup> - 16x<sup>3</sup></span>' },
        { id: 'C', html: '<span class="math">24x<sup>4</sup> - 2</span>' },
        { id: 'D', html: '<span class="math">11x<sup>4</sup> - 16x<sup>3</sup></span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! 8x³ · 3x = 24x⁴ and 8x³ · (-2) = -16x³.',
        B: 'Add exponents when multiplying: x³ · x = x⁴.',
        C: 'Distribute 8x³ to -2 as well (-16x³).',
        D: 'Multiply 8·3 = 24, do not add.'
      },
      explain: '24x⁴ - 16x³.'
    },
    {
      num: 10, section: 'sec3', multi: false, kind: 'mc',
      prompt: 'Divide <span class="math">(x<sup>3</sup> - 4x<sup>2</sup> + x + 6) / (x - 3)</span>.',
      options: [
        { id: 'A', html: '<span class="math">x<sup>2</sup> - x - 2</span>' },
        { id: 'B', html: '<span class="math">x<sup>2</sup> - 7x + 22 + [-60/(x - 3)]</span>' },
        { id: 'C', html: '<span class="math">x<sup>2</sup> - x + 2</span>' },
        { id: 'D', html: '<span class="math">x<sup>2</sup> - x - 4</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! [1, -4, 1, 6] with +3 gives [1, -1, -2 | 0] → x² - x - 2.',
        B: 'Use +3 (not -3) in the synthetic box for (x - 3).',
        C: '1 + (-3) = -2, not +2.',
        D: 'Check the constant term: 1 - 3 = -2.'
      },
      explain: 'x² - x - 2.'
    },
    {
      num: 11, section: 'sec3', multi: false, kind: 'mc',
      prompt: 'Divide <span class="math">(2x<sup>3</sup> + x<sup>2</sup> - 5) / (x - 1)</span>.',
      options: [
        { id: 'A', html: '<span class="math">2x<sup>2</sup> + 3x + 3 + [-2/(x - 1)]</span>' },
        { id: 'B', html: '<span class="math">2x<sup>2</sup> + 3x + [-2/(x - 1)]</span>' },
        { id: 'C', html: '<span class="math">2x<sup>2</sup> + 3x + 3 + [2/(x - 1)]</span>' },
        { id: 'D', html: '<span class="math">2x<sup>2</sup> - x + [-4/(x - 1)]</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! With 0x placeholder [2, 1, 0, -5] and +1: [2, 3, 3 | -2].',
        B: 'You forgot the 0x placeholder!',
        C: 'Remainder is -5 + 3 = -2, not +2.',
        D: 'Use +1 (not -1) for (x - 1) and include 0x.'
      },
      explain: '2x² + 3x + 3 - 2/(x - 1).'
    },
    {
      num: 12, section: 'sec3', multi: false, kind: 'mc',
      prompt: 'Divide <span class="math">(x<sup>3</sup> + 2x<sup>2</sup> - 2x - 3) / (x<sup>2</sup> + x - 1)</span>.',
      options: [
        { id: 'A', html: '<span class="math">x + 1 + [-2x - 2]/(x<sup>2</sup> + x - 1)</span>' },
        { id: 'B', html: '<span class="math">x + 1 + [0]</span>' },
        { id: 'C', html: '<span class="math">x + 1 + [2x + 2]/(x<sup>2</sup> + x - 1)</span>' },
        { id: 'D', html: '<span class="math">x + 1 + [-2]/(x<sup>2</sup> + x - 1)</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! x(x²+x-1) = x³+x²-x leaving x²-x-3; +1(x²+x-1) = x²+x-1; subtracting gives (-x-x) + (-3+1) = -2x - 2.',
        B: '(x + 1)(x² + x - 1) = x³ + 2x² - 1, which does not match -2x - 3.',
        C: 'Sign error subtracting in long division: (-x) - (+x) = -2x and -3 - (-1) = -2.',
        D: 'Don’t drop the -2x remainder term!'
      },
      explain: 'Quotient x + 1 with remainder -2x - 2.'
    },
    {
      num: 13, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'What are the real solutions to <span class="math">f(x) = 0.25(x + 2)(x - 1)(x - 3)</span> shown below?',
      svgPrompt: { kind: 'poly', coeffs: [0.25, -0.5, -1.25, 1.5], range: 5 },
      options: [
        { id: 'A', html: '<span class="math">x = -2, 1, and 3</span>' },
        { id: 'B', html: '<span class="math">x = -3, -1, and 2</span>' },
        { id: 'C', html: '<span class="math">x = 1.5</span>' },
        { id: 'D', html: '<span class="math">x = -0.8 and 2.1</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! The curve crosses the x-axis at x = -2, 1, and 3.',
        B: 'You flipped the signs of the x-intercepts.',
        C: '1.5 is the y-intercept, not the x-intercept solutions.',
        D: 'Those are turning point x-values, not x-intercepts.'
      },
      explain: 'Real solutions are the x-intercepts: -2, 1, and 3.'
    },
    {
      num: 14, section: 'sec1', multi: false, kind: 'mc',
      prompt: 'What is the maximum number of turning points possible for a polynomial of degree <span class="math">8</span>?',
      options: [
        { id: 'A', html: '7' },
        { id: 'B', html: '8' },
        { id: 'C', html: '9' },
        { id: 'D', html: '6' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Max turning points = degree - 1 = 8 - 1 = 7.',
        B: '8 is the degree / max number of zeros, not turning points.',
        C: 'Subtract 1 from degree, do not add 1.',
        D: '8 - 1 = 7, not 6.'
      },
      explain: 'Max turning points = 8 - 1 = 7.'
    }
  ],

  // Practice Test A: 14 questions matching Mod 4 Blueprint (zero verbatim overlap with Mod 4 PDF)
  testA: {
    id: 'testA',
    title: 'Practice Test A',
    subtitle: '14 questions covering all Module 4 Polynomial skills.',
    items: [
      {
        num: 1, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Describe the end behavior of <span class="math">f(x) = -5x<sup>2</sup> + 4x<sup>3</sup> - 7 + 2x</span>.',
        options: [
          { id: 'A', html: 'Left: Down (&darr;), Right: Up (&uarr;)' },
          { id: 'B', html: 'Left: Up (&uarr;), Right: Down (&darr;)' },
          { id: 'C', html: 'Left: Down (&darr;), Right: Down (&darr;)' },
          { id: 'D', html: 'Left: Up (&uarr;), Right: Up (&uarr;)' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Highest degree term is +4x³ (odd degree, positive lead) → falls left, rises right.',
          B: 'Up-left / Down-right is for a NEGATIVE odd leading term.',
          C: 'You looked at the first written term -5x² instead of the highest power +4x³!',
          D: 'Even positive (+x²) goes up on both ends; degree 3 goes in opposite directions.'
        },
        explain: 'Standard order starts with +4x³ (odd, positive) → Left Down, Right Up.'
      },
      {
        num: 2, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Describe the end behavior of <span class="math">g(x) = 4x<sup>4</sup> + 5x - 6x<sup>2</sup> - 3</span>.',
        options: [
          { id: 'A', html: 'Left: Up (&uarr;), Right: Up (&uarr;)' },
          { id: 'B', html: 'Left: Down (&darr;), Right: Down (&darr;)' },
          { id: 'C', html: 'Left: Down (&darr;), Right: Up (&uarr;)' },
          { id: 'D', html: 'Left: Up (&uarr;), Right: Down (&darr;)' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Leading term +4x⁴ has even degree 4 and positive lead → both ends rise.',
          B: 'Both ends down requires a negative leading coefficient.',
          C: 'Opposite ends occur only for odd degrees.',
          D: 'Opposite ends occur only for odd degrees.'
        },
        explain: 'Even degree 4 + positive lead +4 → Left Up, Right Up.'
      },
      {
        num: 3, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Which of the following shows a <strong>quadratic trinomial</strong>?',
        options: [
          { id: 'A', html: '<span class="math">j(x) = 6x<sup>2</sup> - 5x + 3</span>' },
          { id: 'B', html: '<span class="math">h(x) = 3x<sup>3</sup> - 5x</span>' },
          { id: 'C', html: '<span class="math">k(x) = -9x<sup>2</sup></span>' },
          { id: 'D', html: '<span class="math">l(x) = -2x<sup>3</sup> + 4x<sup>2</sup> - x + 7</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Degree 2 (quadratic) and 3 terms (trinomial).',
          B: 'Degree 3 with 2 terms is a cubic binomial.',
          C: '1 term is a quadratic monomial.',
          D: 'Degree 3 with 4 terms is a cubic polynomial.'
        },
        explain: '6x² - 5x + 3 has degree 2 and 3 terms.'
      },
      {
        num: 4, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Which best describes <span class="math">m(x) = -7x<sup>3</sup> + 8</span>?',
        options: [
          { id: 'A', html: 'cubic binomial' },
          { id: 'B', html: 'quadratic trinomial' },
          { id: 'C', html: 'cubic monomial' },
          { id: 'D', html: 'linear binomial' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Degree 3 = cubic; 2 terms = binomial.',
          B: 'Degree 3 is cubic and 2 terms is binomial.',
          C: 'There are 2 terms (-7x³ and +8), not 1.',
          D: 'Exponent 3 is cubic, not linear.'
        },
        explain: 'Degree 3 and 2 terms = cubic binomial.'
      },
      {
        num: 5, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Simplify <span class="math">(4x<sup>3</sup> - 3x + 2x<sup>2</sup>) + (8x<sup>2</sup> - 2x + 5)</span>.',
        options: [
          { id: 'A', html: '<span class="math">4x<sup>3</sup> + 10x<sup>2</sup> - 5x + 5</span>' },
          { id: 'B', html: '<span class="math">12x<sup>5</sup> - 5x + 5</span>' },
          { id: 'C', html: '<span class="math">4x<sup>3</sup> + 5x<sup>2</sup> - 5x + 5</span>' },
          { id: 'D', html: '<span class="math">4x<sup>3</sup> + 10x<sup>2</sup> - x + 5</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! 4x³ + (2 + 8)x² + (-3 - 2)x + 5 = 4x³ + 10x² - 5x + 5.',
          B: 'Never add exponents or combine 4x³ with 8x².',
          C: 'Combine matching x² terms (2x² + 8x² = 10x²), not -3x + 8x².',
          D: '-3x + (-2x) = -5x, not -x.'
        },
        explain: '4x³ + 10x² - 5x + 5.'
      },
      {
        num: 6, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Simplify <span class="math">(5x<sup>3</sup> + 2x - 3) - (2x<sup>3</sup> + 4x<sup>2</sup> - 6x + 4)</span>.',
        options: [
          { id: 'A', html: '<span class="math">3x<sup>3</sup> - 4x<sup>2</sup> + 8x - 7</span>' },
          { id: 'B', html: '<span class="math">3x<sup>3</sup> + 4x<sup>2</sup> - 4x + 1</span>' },
          { id: 'C', html: '<span class="math">7x<sup>3</sup> + 4x<sup>2</sup> - 4x + 1</span>' },
          { id: 'D', html: '<span class="math">3x<sup>3</sup> - 4x<sup>2</sup> - 4x - 7</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Distributing minus gives -2x³ - 4x² + 6x - 4 → 3x³ - 4x² + 8x - 7.',
          B: 'Distribute the minus sign to +4x², -6x, and +4 inside the second group.',
          C: 'You added instead of subtracting.',
          D: '2x - (-6x) = 2x + 6x = 8x, not -4x.'
        },
        explain: '3x³ - 4x² + 8x - 7.'
      },
      {
        num: 7, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Simplify <span class="math">(x + 2)(x<sup>2</sup> - 3x + 5)</span>.',
        options: [
          { id: 'A', html: '<span class="math">x<sup>3</sup> - x<sup>2</sup> - x + 10</span>' },
          { id: 'B', html: '<span class="math">x<sup>3</sup> - 3x + 10</span>' },
          { id: 'C', html: '<span class="math">x<sup>3</sup> + x<sup>2</sup> - x + 10</span>' },
          { id: 'D', html: '<span class="math">x<sup>3</sup> - x<sup>2</sup> + 11x + 10</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! x³ - 3x² + 5x + 2x² - 6x + 10 = x³ - x² - x + 10.',
          B: 'Multiply every term in (x + 2) by every term in the trinomial.',
          C: '-3x² + 2x² = -x², not +x².',
          D: '5x - 6x = -x, not +11x.'
        },
        explain: 'x³ - x² - x + 10.'
      },
      {
        num: 8, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Simplify <span class="math">(x<sup>2</sup> + 2x - 1)(x<sup>2</sup> - 2x - 3)</span>.',
        options: [
          { id: 'A', html: '<span class="math">x<sup>4</sup> - 8x<sup>2</sup> - 4x + 3</span>' },
          { id: 'B', html: '<span class="math">x<sup>4</sup> - 4x<sup>2</sup> + 3</span>' },
          { id: 'C', html: '<span class="math">x<sup>4</sup> + 4x<sup>3</sup> - 8x<sup>2</sup> - 4x + 3</span>' },
          { id: 'D', html: '<span class="math">x<sup>4</sup> - 8x<sup>2</sup> + 4x + 3</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! x⁴ - 2x³ - 3x² + 2x³ - 4x² - 6x - x² + 2x + 3 = x⁴ - 8x² - 4x + 3.',
          B: 'Use a 3×3 area box for all 9 terms, not just vertical pairs.',
          C: '-2x³ + 2x³ cancels out to 0.',
          D: '-6x + 2x = -4x, not +4x.'
        },
        explain: 'x⁴ - 8x² - 4x + 3.'
      },
      {
        num: 9, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Simplify <span class="math">10x<sup>3</sup>(3x - 4)</span>.',
        options: [
          { id: 'A', html: '<span class="math">30x<sup>4</sup> - 40x<sup>3</sup></span>' },
          { id: 'B', html: '<span class="math">30x<sup>3</sup> - 40x<sup>3</sup></span>' },
          { id: 'C', html: '<span class="math">30x<sup>4</sup> - 4</span>' },
          { id: 'D', html: '<span class="math">13x<sup>4</sup> - 40x<sup>3</sup></span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! 10x³ · 3x = 30x⁴ and 10x³ · (-4) = -40x³.',
          B: 'Add exponents when multiplying x³ · x = x⁴.',
          C: 'Distribute 10x³ to -4 too (-40x³).',
          D: 'Multiply 10·3 = 30, do not add.'
        },
        explain: '30x⁴ - 40x³.'
      },
      {
        num: 10, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Divide <span class="math">(x<sup>3</sup> - 5x<sup>2</sup> + 2x + 8) / (x - 2)</span>.',
        options: [
          { id: 'A', html: '<span class="math">x<sup>2</sup> - 3x - 4</span>' },
          { id: 'B', html: '<span class="math">x<sup>2</sup> - 7x + 16 + [-24/(x - 2)]</span>' },
          { id: 'C', html: '<span class="math">x<sup>2</sup> - 3x + 4</span>' },
          { id: 'D', html: '<span class="math">x<sup>2</sup> + 3x - 4</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! [1, -5, 2, 8] with +2 gives [1, -3, -4 | 0] → x² - 3x - 4.',
          B: 'Use +2 (not -2) for (x - 2).',
          C: '2 + (-6) = -4, not +4.',
          D: '-5 + 2 = -3, not +3.'
        },
        explain: 'x² - 3x - 4.'
      },
      {
        num: 11, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Divide <span class="math">(4x<sup>3</sup> - 2x<sup>2</sup> + 7) / (x - 1)</span>.',
        options: [
          { id: 'A', html: '<span class="math">4x<sup>2</sup> + 2x + 2 + [9/(x - 1)]</span>' },
          { id: 'B', html: '<span class="math">4x<sup>2</sup> + 2x + [9/(x - 1)]</span>' },
          { id: 'C', html: '<span class="math">4x<sup>2</sup> + 2x + 2 + [-9/(x - 1)]</span>' },
          { id: 'D', html: '<span class="math">4x<sup>2</sup> - 6x + [13/(x - 1)]</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! With 0x placeholder [4, -2, 0, 7] and +1: [4, 2, 2 | 9].',
          B: 'Don’t forget the 0x placeholder!',
          C: 'Remainder is 7 + 2 = +9, not -9.',
          D: 'Use +1 (not -1) for (x - 1) and include 0x.'
        },
        explain: '4x² + 2x + 2 + 9/(x - 1).'
      },
      {
        num: 12, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Divide <span class="math">(x<sup>3</sup> + 3x<sup>2</sup> + x - 3) / (x<sup>2</sup> + 2x - 1)</span>.',
        options: [
          { id: 'A', html: '<span class="math">x + 1 + [-2/(x<sup>2</sup> + 2x - 1)]</span>' },
          { id: 'B', html: '<span class="math">x + 1</span>' },
          { id: 'C', html: '<span class="math">x + 1 + [2/(x<sup>2</sup> + 2x - 1)]</span>' },
          { id: 'D', html: '<span class="math">x + 1 + [-2x/(x<sup>2</sup> + 2x - 1)]</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! (x + 1)(x² + 2x - 1) = x³ + 3x² + x - 1; subtracting from x³ + 3x² + x - 3 leaves -3 - (-1) = -2.',
          B: 'Check the constant: -3 - (-1) = -2, so there is a remainder of -2.',
          C: 'Sign error subtracting -1: -3 - (-1) = -3 + 1 = -2, not +2.',
          D: 'The x-terms cancel completely (2x - 2x = 0).'
        },
        explain: 'Quotient x + 1 with remainder -2.'
      },
      {
        num: 13, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'What are the solutions to the polynomial function <span class="math">f(x) = 0.25(x + 3)(x + 1)(x - 2)</span> graphed below?',
        svgPrompt: { kind: 'poly', coeffs: [0.25, 0.5, -1.25, -1.5], range: 5 },
        options: [
          { id: 'A', html: '<span class="math">x = -3, -1, and 2</span>' },
          { id: 'B', html: '<span class="math">x = -2, 1, and 3</span>' },
          { id: 'C', html: '<span class="math">x = -1.5</span>' },
          { id: 'D', html: '<span class="math">x = -2.1 and 0.8</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! The graph crosses the x-axis at -3, -1, and 2.',
          B: 'You flipped the signs of the x-intercepts.',
          C: '-1.5 is the y-intercept, not the x-intercept solutions.',
          D: 'Those are turning points, not x-intercepts.'
        },
        explain: 'x-intercepts are x = -3, -1, and 2.'
      },
      {
        num: 14, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'What is the maximum number of turning points possible for a polynomial function with <strong>degree 7</strong>?',
        options: [
          { id: 'A', html: '6' },
          { id: 'B', html: '7' },
          { id: 'C', html: '8' },
          { id: 'D', html: '5' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Max turning points = degree - 1 = 7 - 1 = 6.',
          B: '7 is the degree / max zeros, not turning points.',
          C: 'Subtract 1 from 7, do not add 1.',
          D: '7 - 1 = 6, not 5.'
        },
        explain: '7 - 1 = 6 turning points.'
      }
    ]
  },

  // Practice Test B: 14 distinct questions matching Mod 4 Blueprint
  testB: {
    id: 'testB',
    title: 'Practice Test B',
    subtitle: '14 new questions · Second full Module 4 practice test.',
    items: [
      {
        num: 1, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Describe the end behavior of <span class="math">f(x) = 7x<sup>2</sup> - 6x<sup>3</sup> + 3 - x</span>.',
        options: [
          { id: 'A', html: 'Left: Up (&uarr;), Right: Down (&darr;)' },
          { id: 'B', html: 'Left: Down (&darr;), Right: Up (&uarr;)' },
          { id: 'C', html: 'Left: Up (&uarr;), Right: Up (&uarr;)' },
          { id: 'D', html: 'Left: Down (&darr;), Right: Down (&darr;)' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Leading term is -6x³ (odd degree, negative lead) → rises left, falls right.',
          B: 'Down-left / Up-right is for a positive odd leading term.',
          C: 'Look at -6x³, not 7x²!',
          D: 'Even negative falls on both ends; odd goes opposite directions.'
        },
        explain: 'Leading term -6x³ → Left Up, Right Down.'
      },
      {
        num: 2, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Describe the end behavior of <span class="math">g(x) = -2x<sup>4</sup> + 3x + 4x<sup>2</sup> + 5</span>.',
        options: [
          { id: 'A', html: 'Left: Down (&darr;), Right: Down (&darr;)' },
          { id: 'B', html: 'Left: Up (&uarr;), Right: Up (&uarr;)' },
          { id: 'C', html: 'Left: Up (&uarr;), Right: Down (&darr;)' },
          { id: 'D', html: 'Left: Down (&darr;), Right: Up (&uarr;)' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Leading term -2x⁴ has even degree 4 and negative lead → both ends go down.',
          B: 'Both up requires a positive leading coefficient.',
          C: 'Opposite ends occur only for odd degrees.',
          D: 'Opposite ends occur only for odd degrees.'
        },
        explain: 'Even degree 4 + negative lead -2 → both ends down.'
      },
      {
        num: 3, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Which polynomial below is a <strong>quartic binomial</strong>?',
        options: [
          { id: 'A', html: '<span class="math">p(x) = -3x<sup>4</sup> + 5x</span>' },
          { id: 'B', html: '<span class="math">q(x) = 4x<sup>3</sup> - 5x</span>' },
          { id: 'C', html: '<span class="math">r(x) = -3x<sup>4</sup> + 5x - 1</span>' },
          { id: 'D', html: '<span class="math">s(x) = -3x<sup>4</sup></span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Degree 4 (quartic) and 2 terms (binomial).',
          B: 'Degree 3 is cubic, not quartic.',
          C: '3 terms is a quartic trinomial.',
          D: '1 term is a quartic monomial.'
        },
        explain: '-3x⁴ + 5x has degree 4 and 2 terms.'
      },
      {
        num: 4, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'Which best describes <span class="math">m(x) = 8x<sup>3</sup> - 5x + 2</span>?',
        options: [
          { id: 'A', html: 'cubic trinomial' },
          { id: 'B', html: 'quadratic trinomial' },
          { id: 'C', html: 'cubic binomial' },
          { id: 'D', html: 'quartic trinomial' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Degree 3 = cubic; 3 terms = trinomial.',
          B: 'Degree 3 is cubic (quadratic is degree 2).',
          C: 'There are 3 terms, so it is a trinomial.',
          D: 'Quartic is degree 4.'
        },
        explain: 'Degree 3 and 3 terms = cubic trinomial.'
      },
      {
        num: 5, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Simplify <span class="math">(6x<sup>3</sup> - 4x + 3x<sup>2</sup>) + (5x<sup>2</sup> - 5x + 9)</span>.',
        options: [
          { id: 'A', html: '<span class="math">6x<sup>3</sup> + 8x<sup>2</sup> - 9x + 9</span>' },
          { id: 'B', html: '<span class="math">11x<sup>5</sup> - 9x + 9</span>' },
          { id: 'C', html: '<span class="math">6x<sup>3</sup> + x<sup>2</sup> - 9x + 9</span>' },
          { id: 'D', html: '<span class="math">6x<sup>3</sup> + 8x<sup>2</sup> + x + 9</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! 6x³ + (3 + 5)x² + (-4 - 5)x + 9 = 6x³ + 8x² - 9x + 9.',
          B: 'Do not combine 6x³ and 5x² or add exponents.',
          C: 'Combine 3x² + 5x² = 8x², not -4x + 5x².',
          D: '-4x + (-5x) = -9x, not +x.'
        },
        explain: '6x³ + 8x² - 9x + 9.'
      },
      {
        num: 6, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Simplify <span class="math">(6x<sup>3</sup> + 3x - 2) - (4x<sup>3</sup> + 5x<sup>2</sup> - 2x + 7)</span>.',
        options: [
          { id: 'A', html: '<span class="math">2x<sup>3</sup> - 5x<sup>2</sup> + 5x - 9</span>' },
          { id: 'B', html: '<span class="math">2x<sup>3</sup> + 5x<sup>2</sup> + x + 5</span>' },
          { id: 'C', html: '<span class="math">10x<sup>3</sup> + 5x<sup>2</sup> + x + 5</span>' },
          { id: 'D', html: '<span class="math">2x<sup>3</sup> - 5x<sup>2</sup> + x - 9</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! -4x³ - 5x² + 2x - 7 combined with 6x³ + 3x - 2 gives 2x³ - 5x² + 5x - 9.',
          B: 'Distribute the negative sign to ALL terms in the second polynomial!',
          C: 'You added instead of subtracting.',
          D: '3x - (-2x) = 3x + 2x = 5x, not +x.'
        },
        explain: '2x³ - 5x² + 5x - 9.'
      },
      {
        num: 7, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Simplify <span class="math">(x - 2)(x<sup>2</sup> + 4x - 3)</span>.',
        options: [
          { id: 'A', html: '<span class="math">x<sup>3</sup> + 2x<sup>2</sup> - 11x + 6</span>' },
          { id: 'B', html: '<span class="math">x<sup>3</sup> + 4x + 6</span>' },
          { id: 'C', html: '<span class="math">x<sup>3</sup> + 6x<sup>2</sup> - 11x + 6</span>' },
          { id: 'D', html: '<span class="math">x<sup>3</sup> + 2x<sup>2</sup> + 5x - 6</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! x³ + 4x² - 3x - 2x² - 8x + 6 = x³ + 2x² - 11x + 6.',
          B: 'Multiply every term in (x - 2) by every term in the trinomial.',
          C: '4x² - 2x² = 2x², not 6x².',
          D: '-3x - 8x = -11x and (-2)(-3) = +6.'
        },
        explain: 'x³ + 2x² - 11x + 6.'
      },
      {
        num: 8, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Simplify <span class="math">(x<sup>2</sup> - x + 2)(x<sup>2</sup> + x - 3)</span>.',
        options: [
          { id: 'A', html: '<span class="math">x<sup>4</sup> - 2x<sup>2</sup> + 5x - 6</span>' },
          { id: 'B', html: '<span class="math">x<sup>4</sup> - x<sup>2</sup> - 6</span>' },
          { id: 'C', html: '<span class="math">x<sup>4</sup> + 2x<sup>3</sup> - 2x<sup>2</sup> + 5x - 6</span>' },
          { id: 'D', html: '<span class="math">x<sup>4</sup> - 2x<sup>2</sup> - x - 6</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! x⁴ + x³ - 3x² - x³ - x² + 3x + 2x² + 2x - 6 = x⁴ - 2x² + 5x - 6.',
          B: 'Multiply all 9 pairs, not just vertical terms.',
          C: 'x³ - x³ cancels out to 0.',
          D: '3x + 2x = 5x, not -x.'
        },
        explain: 'x⁴ - 2x² + 5x - 6.'
      },
      {
        num: 9, section: 'sec2', multi: false, kind: 'mc',
        prompt: 'Simplify <span class="math">11x<sup>3</sup>(2x - 5)</span>.',
        options: [
          { id: 'A', html: '<span class="math">22x<sup>4</sup> - 55x<sup>3</sup></span>' },
          { id: 'B', html: '<span class="math">22x<sup>3</sup> - 55x<sup>3</sup></span>' },
          { id: 'C', html: '<span class="math">22x<sup>4</sup> - 5</span>' },
          { id: 'D', html: '<span class="math">13x<sup>4</sup> - 55x<sup>3</sup></span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! 11x³ · 2x = 22x⁴ and 11x³ · (-5) = -55x³.',
          B: 'Add exponents: x³ · x = x⁴.',
          C: 'Multiply 11x³ by -5 as well (-55x³).',
          D: 'Multiply 11·2 = 22, do not add.'
        },
        explain: '22x⁴ - 55x³.'
      },
      {
        num: 10, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Divide <span class="math">(x<sup>3</sup> - 6x<sup>2</sup> + 5x + 12) / (x - 3)</span>.',
        options: [
          { id: 'A', html: '<span class="math">x<sup>2</sup> - 3x - 4</span>' },
          { id: 'B', html: '<span class="math">x<sup>2</sup> - 9x + 32 + [-84/(x - 3)]</span>' },
          { id: 'C', html: '<span class="math">x<sup>2</sup> - 3x + 4</span>' },
          { id: 'D', html: '<span class="math">x<sup>2</sup> + 3x - 4</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! [1, -6, 5, 12] with +3 gives [1, -3, -4 | 0] → x² - 3x - 4.',
          B: 'Use +3 (not -3) for divisor (x - 3).',
          C: '5 + (-9) = -4, not +4.',
          D: '-6 + 3 = -3, not +3.'
        },
        explain: 'x² - 3x - 4.'
      },
      {
        num: 11, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Divide <span class="math">(5x<sup>3</sup> - 2x<sup>2</sup> + 4) / (x - 1)</span>.',
        options: [
          { id: 'A', html: '<span class="math">5x<sup>2</sup> + 3x + 3 + [7/(x - 1)]</span>' },
          { id: 'B', html: '<span class="math">5x<sup>2</sup> + 3x + [7/(x - 1)]</span>' },
          { id: 'C', html: '<span class="math">5x<sup>2</sup> + 3x + 3 + [-7/(x - 1)]</span>' },
          { id: 'D', html: '<span class="math">5x<sup>2</sup> - 7x + [11/(x - 1)]</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! With 0x placeholder [5, -2, 0, 4] and +1: [5, 3, 3 | 7].',
          B: 'Include the 0x placeholder!',
          C: 'Remainder is 4 + 3 = +7, not -7.',
          D: 'Use +1 (not -1) for (x - 1) and include 0x.'
        },
        explain: '5x² + 3x + 3 + 7/(x - 1).'
      },
      {
        num: 12, section: 'sec3', multi: false, kind: 'mc',
        prompt: 'Divide <span class="math">(x<sup>3</sup> + 4x<sup>2</sup> + 2x - 5) / (x<sup>2</sup> + 2x - 1)</span>.',
        options: [
          { id: 'A', html: '<span class="math">x + 2 + [-x - 3]/(x<sup>2</sup> + 2x - 1)</span>' },
          { id: 'B', html: '<span class="math">x + 2</span>' },
          { id: 'C', html: '<span class="math">x + 2 + [x + 3]/(x<sup>2</sup> + 2x - 1)</span>' },
          { id: 'D', html: '<span class="math">x + 2 + [-x + 3]/(x<sup>2</sup> + 2x - 1)</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! x(x²+2x-1) = x³+2x²-x leaving 2x²+3x-5; +2(x²+2x-1) = 2x²+4x-2; subtracting gives (3x-4x) + (-5+2) = -x - 3.',
          B: 'Check the remaining terms after subtracting 2x² + 4x - 2: -x - 3 ≠ 0.',
          C: 'Sign error subtracting 4x and -2: 3x - 4x = -x and -5 - (-2) = -3.',
          D: '-5 - (-2) = -5 + 2 = -3, not +3.'
        },
        explain: 'Quotient x + 2 with remainder -x - 3.'
      },
      {
        num: 13, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'What are the solutions to <span class="math">f(x) = 0.25(x + 1)(x - 2)(x - 4)</span> shown below?',
        svgPrompt: { kind: 'poly', coeffs: [0.25, -1.25, 0.5, 2], range: 5 },
        options: [
          { id: 'A', html: '<span class="math">x = -1, 2, and 4</span>' },
          { id: 'B', html: '<span class="math">x = -4, -2, and 1</span>' },
          { id: 'C', html: '<span class="math">x = 2</span>' },
          { id: 'D', html: '<span class="math">x = 0.2 and 3.1</span>' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! The curve crosses the x-axis at -1, 2, and 4.',
          B: 'You flipped the signs of the x-intercepts.',
          C: '(0, 2) is the y-intercept; there are three x-intercepts.',
          D: 'Those are turning points, not x-intercepts.'
        },
        explain: 'x-intercepts are x = -1, 2, and 4.'
      },
      {
        num: 14, section: 'sec1', multi: false, kind: 'mc',
        prompt: 'What is the maximum number of turning points possible for a polynomial function with <strong>degree 4</strong>?',
        options: [
          { id: 'A', html: '3' },
          { id: 'B', html: '4' },
          { id: 'C', html: '5' },
          { id: 'D', html: '2' }
        ],
        ans: ['A'],
        optionFeedback: {
          A: 'Correct! Max turning points = degree - 1 = 4 - 1 = 3.',
          B: '4 is the degree / max zeros, not turning points.',
          C: 'Subtract 1 from 4, do not add 1.',
          D: '4 - 1 = 3, not 2.'
        },
        explain: '4 - 1 = 3 turning points.'
      }
    ]
  }
};

  return MOD4;
})();

const MOD1_SCAFFOLDS = (() => {
// Algebra 1 Scaffolded Questions (Level 2 Medium Bridge & Level 1 Easy Foundation)
// Paired 1-to-1 with Module 1 Diagnostic Questions q1..q15
const MOD1_SCAFFOLDS = {
  q1: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Linear vs. Nonlinear Equations',
      prompt: 'Which equation represents a <strong>linear</strong> function (straight line with constant slope)?',
      options: [
        { id: 'A', html: '<span class="math">y = -3x + 7</span>' },
        { id: 'B', html: '<span class="math">y = x<sup>2</sup> - 4</span>' },
        { id: 'C', html: '<span class="math">y = <span class="frac"><span>6</span><span>x</span></span></span>' },
        { id: 'D', html: '<span class="math">y = |x| + 2</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! y = -3x + 7 is in slope-intercept form y = mx + b with x to the 1st power.',
        B: 'x² gives a U-shaped parabola, not a straight line (exponent on x is 2).',
        C: 'Dividing by x creates a curved hyperbola (rational function), not a line.',
        D: '|x| creates a sharp V-shape with two different slopes, which is nonlinear.'
      },
      explain: 'Linear functions can always be written in the form y = mx + b where x has exponent 1 and is never in a denominator or absolute value.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Constant Rate of Change in Tables',
      prompt: 'A table has points <span class="math">(0, 3), (1, 7), (2, 11), (3, 15)</span>. As <span class="math">x</span> increases by 1, what happens to <span class="math">y</span>?',
      options: [
        { id: 'A', html: '<span class="math">y</span> increases by a constant <span class="math">+4</span>, so the pattern is linear.' },
        { id: 'B', html: '<span class="math">y</span> increases by different amounts each time, so it is nonlinear.' },
        { id: 'C', html: '<span class="math">y</span> decreases by <span class="math">-4</span> each step.' },
        { id: 'D', html: '<span class="math">y</span> multiplies by <span class="math">4</span> each step.' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! 7 - 3 = 4, 11 - 7 = 4, and 15 - 11 = 4 — a constant +4 change means linear.',
        B: 'Check the differences: 7 - 3 = 4, 11 - 7 = 4, 15 - 11 = 4. They are all equal.',
        C: 'The y-values go up from 3 to 7 to 11 to 15, so the change is positive, not negative.',
        D: '3 × 4 = 12 (not 7), so it is adding 4 rather than multiplying by 4.'
      },
      explain: 'Subtract consecutive y-values when x goes up by 1: 7 - 3 = 4, 11 - 7 = 4, 15 - 11 = 4. Constant differences define a linear function.'
    }
  },

  q2: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Finding an x-Intercept Algebraically',
      prompt: 'Find the <strong>x-intercept</strong> of the linear equation <span class="math">2x + 5y = 20</span>.',
      options: [
        { id: 'A', html: '<span class="math">(0, 4)</span>' },
        { id: 'B', html: '<span class="math">(10, 0)</span>' },
        { id: 'C', html: '<span class="math">(4, 0)</span>' },
        { id: 'D', html: '<span class="math">(0, 10)</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '(0, 4) is the y-intercept (found by setting x = 0 instead of y = 0).',
        B: 'Correct! Setting y = 0 gives 2x = 20, so x = 10 -> (10, 0).',
        C: '20 ÷ 5 = 4 is the y-value when x = 0, not the x-intercept.',
        D: 'You found x = 10 correctly, but wrote it in the y-slot instead of (x, y) = (10, 0).'
      },
      explain: 'To find the x-intercept, substitute y = 0: 2x + 5(0) = 20 gives 2x = 20, so x = 10 -> (10, 0).'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Meaning of an x-Intercept',
      prompt: 'Which coordinate is ALWAYS equal to <span class="math">0</span> at any <strong>x-intercept</strong> on a graph?',
      options: [
        { id: 'A', html: 'The <span class="math">x</span>-coordinate is <span class="math">0</span>' },
        { id: 'B', html: 'The <span class="math">y</span>-coordinate is <span class="math">0</span>' },
        { id: 'C', html: 'Both <span class="math">x</span> and <span class="math">y</span> are <span class="math">1</span>' },
        { id: 'D', html: 'Neither coordinate can be <span class="math">0</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'When x = 0, the point lies on the y-axis (that is the y-intercept).',
        B: 'Correct! Every point on the horizontal x-axis has height y = 0.',
        C: '(1, 1) does not lie on either axis.',
        D: 'Intercepts lie directly on an axis, so one coordinate is always 0.'
      },
      explain: 'An x-intercept is where a graph crosses the horizontal x-axis, and every point on the x-axis has y = 0.'
    }
  },

  q3: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Range of a Downward Parabola',
      prompt: 'A parabola opens <strong>downward</strong> and has its highest point (vertex) at <span class="math">(2, 6)</span>. What is its <strong>Range</strong>?',
      options: [
        { id: 'A', html: '<span class="math">y &ge; 6</span>' },
        { id: 'B', html: '<span class="math">y &le; 6</span>' },
        { id: 'C', html: '<span class="math">x &le; 2</span>' },
        { id: 'D', html: 'All real numbers' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'y ≥ 6 describes an upward-opening parabola whose lowest y-value is 6.',
        B: 'Correct! Since (2, 6) is the highest point, all y-values are at or below 6 (y ≤ 6).',
        C: 'Range measures y-values (vertical height), not x-values.',
        D: 'A parabola has a maximum or minimum y-value, so its range is bounded (not all real numbers).'
      },
      explain: 'When a parabola opens downward, the vertex y-value (k = 6) is the maximum height, so Range is y ≤ 6.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Domain (x) vs. Range (y)',
      prompt: 'When reading a graph, which set of values represents the <strong>Range</strong>?',
      options: [
        { id: 'A', html: 'All valid input <span class="math">x</span>-values (left to right)' },
        { id: 'B', html: 'All valid output <span class="math">y</span>-values (bottom to top)' },
        { id: 'C', html: 'Only the slope of the line' },
        { id: 'D', html: 'Only positive whole numbers' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'All input x-values (left to right) represent the Domain, not the Range.',
        B: 'Correct! Domain is x (left-to-right), and Range is y (bottom-to-top).',
        C: 'Slope measures steepness, whereas Range is the set of y-outputs.',
        D: 'Range can include negative numbers, fractions, and decimals depending on the graph.'
      },
      explain: 'Remember: Domain = x (inputs, left to right) and Range = y (outputs, bottom to top).'
    }
  },

  q4: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Discrete vs. Continuous Contexts',
      prompt: 'Which real-world relationship is best modeled by a <strong>discrete</strong> graph (separate dots, not connected)?',
      options: [
        { id: 'A', html: 'Number of movie tickets bought vs. total cost' },
        { id: 'B', html: 'Height of a growing sunflower over 30 days' },
        { id: 'C', html: 'Water temperature cooling over 10 minutes' },
        { id: 'D', html: 'Distance driven by a car over 2 hours' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! You can only buy whole numbers of tickets (0, 1, 2, 3...), not 2.4 tickets.',
        B: 'Height changes smoothly at every instant in time, so it is continuous.',
        C: 'Temperature changes smoothly without skipping fractional values, so it is continuous.',
        D: 'Time and distance both flow smoothly without gaps, making a continuous graph.'
      },
      explain: 'Discrete situations involve countable whole items (tickets, quizzes, people) where fractional inputs do not make sense.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Visualizing Discrete vs. Continuous Graphs',
      prompt: 'How can you tell visually that a graph is <strong>discrete</strong>?',
      options: [
        { id: 'A', html: 'It is made of isolated, unconnected dots.' },
        { id: 'B', html: 'It is a single unbroken line or curve with arrows.' },
        { id: 'C', html: 'It goes downhill from left to right.' },
        { id: 'D', html: 'It passes through the origin <span class="math">(0, 0)</span>.' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Separate, unconnected points mean only specific isolated values exist (discrete).',
        B: 'An unbroken line or smooth curve represents a continuous relationship.',
        C: 'Direction (increasing vs. decreasing) does not determine discrete vs. continuous.',
        D: 'Passing through (0, 0) can happen in either discrete or continuous graphs.'
      },
      explain: 'Discrete graphs consist of distinct, unconnected points; continuous graphs are connected lines or curves.'
    }
  },

  q5: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Writing Inequalities in Interval Notation',
      prompt: 'Write the inequality <span class="math">x &ge; 4</span> in <strong>interval notation</strong>.',
      options: [
        { id: 'A', html: '<span class="math">(4, &infin;)</span>' },
        { id: 'B', html: '<span class="math">[4, &infin;)</span>' },
        { id: 'C', html: '<span class="math">[4, &infin;]</span>' },
        { id: 'D', html: '<span class="math">(-&infin;, 4]</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Parenthesis (4, ...) excludes 4, which would mean x > 4 instead of x ≥ 4.',
        B: 'Correct! ≥ uses a square bracket [ at 4, and ∞ always uses a parenthesis ).',
        C: 'Infinity (∞) is a concept, not a reachable number, so it NEVER uses a bracket ].',
        D: '(-∞, 4] represents x ≤ 4 (values less than or equal to 4), not x ≥ 4.'
      },
      explain: 'Because x ≥ 4 includes 4, start with bracket [4, and go upward to +∞ with parenthesis: [4, ∞).'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Included vs. Excluded Endpoints',
      prompt: 'In interval notation, when do we use a square bracket <span class="math">[</span> or <span class="math">]</span> at a number?',
      options: [
        { id: 'A', html: 'When the endpoint is NOT included (<span class="math">&lt;</span> or <span class="math">&gt;</span>)' },
        { id: 'B', html: 'When the endpoint IS included (<span class="math">&le;</span> or <span class="math">&ge;</span>)' },
        { id: 'C', html: 'Always around <span class="math">&infin;</span> and <span class="math">-&infin;</span>' },
        { id: 'D', html: 'Only when the number is negative' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Strict inequalities (< or >) use parentheses ( or ), not brackets.',
        B: 'Correct! Brackets [ ] mean "or equal to" (closed dot / included endpoint).',
        C: 'Infinity always gets parentheses ( or ), never square brackets.',
        D: 'Sign of the number does not decide brackets vs. parentheses; ≤ / ≥ vs. < / > does.'
      },
      explain: 'Think of brackets [ ] as having flat corners matching the "equals bar" in ≤ and ≥.'
    }
  },

  q6: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'End Behavior of a Linear Function',
      prompt: 'For the line <span class="math">f(x) = 3x - 5</span>, what happens to <span class="math">y</span> as <span class="math">x &rarr; -&infin;</span> (far to the left)?',
      options: [
        { id: 'A', html: '<span class="math">y &rarr; -&infin;</span>' },
        { id: 'B', html: '<span class="math">y &rarr; +&infin;</span>' },
        { id: 'C', html: '<span class="math">y &rarr; -5</span>' },
        { id: 'D', html: '<span class="math">y &rarr; 0</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Multiplying a huge negative x by +3 gives a huge negative y (line goes down on the left).',
        B: 'With positive slope 3, the line rises to +∞ on the right, not on the left.',
        C: '-5 is the y-intercept at x = 0, not where y goes as x heads to -∞.',
        D: 'A non-horizontal line keeps dropping forever to -∞ on one side and rising to +∞ on the other.'
      },
      explain: 'Test a large negative number like x = -1000: 3(-1000) - 5 = -3005, so as x -> -∞, y -> -∞.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Reading Infinity Direction Arrows',
      prompt: 'What does <span class="math">x &rarr; -&infin;</span> mean on a coordinate grid?',
      options: [
        { id: 'A', html: 'Moving far to the <strong>right</strong>' },
        { id: 'B', html: 'Moving far to the <strong>left</strong>' },
        { id: 'C', html: 'Moving straight <strong>up</strong>' },
        { id: 'D', html: 'Stopping at <span class="math">x = -1</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Moving far to the right corresponds to x -> +∞.',
        B: 'Correct! Negative x-values lie to the left of the origin, so x -> -∞ means far left.',
        C: 'Up and down describe the y-axis (y -> ±∞), not x.',
        D: '-∞ grows negative without bound, never stopping at -1.'
      },
      explain: 'On the horizontal x-axis, negative numbers continue left forever: x -> -∞ means "far to the left."'
    }
  },

  q7: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Comparing Function Minimums',
      prompt: 'Function <span class="math">f(x)</span> has a minimum value of <span class="math">-2</span>, and function <span class="math">g(x)</span> has a minimum value of <span class="math">1</span>. Which function has the <strong>lesser</strong> (lower) minimum?',
      options: [
        { id: 'A', html: '<span class="math">f(x)</span> because <span class="math">-2 &lt; 1</span>' },
        { id: 'B', html: '<span class="math">g(x)</span> because <span class="math">1 &gt; -2</span>' },
        { id: 'C', html: 'They are equal' },
        { id: 'D', html: 'Cannot tell without knowing <span class="math">x</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! "Lesser" means smaller/lower on the number line, and -2 is less than 1.',
        B: '1 is greater than -2, so g(x) has the higher minimum.',
        C: '-2 and 1 are different heights.',
        D: 'Minimum value already tells you the lowest y-height, regardless of x.'
      },
      explain: 'Compare the minimum output values directly: -2 is lower than 1 (-2 < 1), so f(x) has the lesser minimum.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Maximum / Minimum Value from a Vertex',
      prompt: 'If a U-shaped graph has its lowest point at <span class="math">(5, -4)</span>, what is its <strong>minimum value</strong>?',
      options: [
        { id: 'A', html: '<span class="math">5</span>' },
        { id: 'B', html: '<span class="math">-4</span>' },
        { id: 'C', html: '<span class="math">1</span>' },
        { id: 'D', html: '<span class="math">9</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '5 is the x-coordinate (WHERE the minimum occurs), not the minimum height.',
        B: 'Correct! The minimum value is always the lowest y-coordinate, which is -4.',
        C: 'Do not add 5 + (-4); read the y-coordinate directly.',
        D: 'Do not subtract 5 - (-4); read the y-coordinate -4.'
      },
      explain: 'A function’s minimum or maximum value is always its y-coordinate (height). Here the lowest y is -4.'
    }
  },

  q8: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Testing f(-x) vs. f(x)',
      prompt: 'For <span class="math">f(x) = x<sup>2</sup> + 3</span>, evaluate <span class="math">f(-2)</span> and compare it with <span class="math">f(2)</span>.',
      options: [
        { id: 'A', html: '<span class="math">f(-2) = -1</span>, different from <span class="math">f(2) = 7</span>' },
        { id: 'B', html: '<span class="math">f(-2) = 7</span>, which equals <span class="math">f(2) = 7</span>' },
        { id: 'C', html: '<span class="math">f(-2) = -7</span>, opposite of <span class="math">f(2) = 7</span>' },
        { id: 'D', html: '<span class="math">f(-2) = 1</span>, different from <span class="math">f(2) = 7</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '(-2)² is +4, not -4! Squaring a negative makes it positive: 4 + 3 = 7.',
        B: 'Correct! (-2)² + 3 = 4 + 3 = 7 = f(2). Even functions match on opposite inputs (y-axis symmetry).',
        C: '(-2)² = +4, so both terms stay positive (4 + 3 = 7).',
        D: 'Multiply (-2)(-2) = +4, not -2.'
      },
      explain: 'Because (-2)² = +4, f(-2) = 4 + 3 = 7 = f(2). Points (-2, 7) and (2, 7) mirror across the y-axis.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Squaring Negative Numbers',
      prompt: 'Evaluate <span class="math">(-3)<sup>2</sup></span>.',
      options: [
        { id: 'A', html: '<span class="math">-9</span>' },
        { id: 'B', html: '<span class="math">-6</span>' },
        { id: 'C', html: '<span class="math">9</span>' },
        { id: 'D', html: '<span class="math">6</span>' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: 'The parentheses include the minus sign: (-3)(-3) = +9, not -9.',
        B: 'An exponent of 2 means multiply (-3) by itself, not (-3) × 2.',
        C: 'Correct! (-3) × (-3) = +9 because two negatives multiply to a positive.',
        D: '(-3)² means (-3) × (-3) = 9, not 3 + 3.'
      },
      explain: 'With parentheses, (-3)² = (-3)(-3) = 9.'
    }
  },

  q9: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Identifying a Relative Minimum',
      prompt: 'A smooth curve decreases until it reaches a valley at <span class="math">(-1, -4)</span>, then increases afterward. What feature is at <span class="math">(-1, -4)</span>?',
      options: [
        { id: 'A', html: 'Relative maximum at <span class="math">x = -1</span>' },
        { id: 'B', html: 'Relative minimum at <span class="math">x = -1</span>' },
        { id: 'C', html: 'Relative minimum at <span class="math">x = -4</span>' },
        { id: 'D', html: 'An x-intercept' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'A valley (decreasing then increasing) is a low point (minimum), not a peak (maximum).',
        B: 'Correct! Decreasing-to-increasing forms a valley (relative minimum) located at x = -1.',
        C: '-4 is the y-coordinate (height), whereas x = -1 gives the horizontal location.',
        D: 'At (-1, -4), y = -4 ≠ 0, so it is not on the x-axis.'
      },
      explain: 'When a graph switches from going down to going up, the bottom of the valley is a relative minimum; its x-location is the first coordinate (-1).'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Reading (x, y) Coordinates',
      prompt: 'In the ordered pair <span class="math">(2, -5)</span>, what is the <strong>x-value</strong>?',
      options: [
        { id: 'A', html: '<span class="math">-5</span>' },
        { id: 'B', html: '<span class="math">2</span>' },
        { id: 'C', html: '<span class="math">-3</span>' },
        { id: 'D', html: '<span class="math">5</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '-5 is the second number, which is the y-coordinate.',
        B: 'Correct! Ordered pairs are always written (x, y), so the x-value is 2.',
        C: 'Do not add the two coordinates together.',
        D: 'Both value and slot matter: the x-coordinate is the first number, 2.'
      },
      explain: 'Coordinates are always listed alphabetically as (x, y): first x, second y.'
    }
  },

  q10: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'End Behavior of Even-Degree Negative Functions',
      prompt: 'Consider <span class="math">f(x) = -x<sup>2</sup></span>. Which describes its two ends?',
      options: [
        { id: 'A', html: 'Left goes up (<span class="math">+&infin;</span>), right goes up (<span class="math">+&infin;</span>)' },
        { id: 'B', html: 'Left goes down (<span class="math">-&infin;</span>), right goes down (<span class="math">-&infin;</span>)' },
        { id: 'C', html: 'Left goes down (<span class="math">-&infin;</span>), right goes up (<span class="math">+&infin;</span>)' },
        { id: 'D', html: 'Left goes up (<span class="math">+&infin;</span>), right goes down (<span class="math">-&infin;</span>)' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Both ends go up for +x², not -x².',
        B: 'Correct! x² is always positive for large ±x, and the leading minus sign flips both ends downward to -∞.',
        C: 'Opposite ends occur for odd powers like x³, not even powers like x².',
        D: 'Even powers always have matching ends (either both up or both down).'
      },
      explain: 'Because (-100)² = +10,000 and (+100)² = +10,000, the minus sign in -x² makes both ends go down to -∞.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Identifying the Leading Term',
      prompt: 'Which term is the <strong>leading term</strong> (highest power of <span class="math">x</span>) in <span class="math">3x - 4x<sup>2</sup> + 7</span>?',
      options: [
        { id: 'A', html: '<span class="math">3x</span>' },
        { id: 'B', html: '<span class="math">-4x<sup>2</sup></span>' },
        { id: 'C', html: '<span class="math">4x<sup>2</sup></span>' },
        { id: 'D', html: '<span class="math">7</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '3x has exponent 1, which is smaller than exponent 2.',
        B: 'Correct! -4x² has the highest exponent (degree 2), and keep the negative sign attached to it.',
        C: 'Be sure to include the minus sign that belongs in front of 4x².',
        D: '7 is the constant term (degree 0), not the leading term.'
      },
      explain: 'The leading term is the term with the largest exponent on x, including its sign: -4x².'
    }
  },

  q11: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Vertical Translation of Parent Function',
      prompt: 'Compared to the parent function <span class="math">y = |x|</span>, how does the graph of <span class="math">y = |x| + 5</span> shift?',
      options: [
        { id: 'A', html: '5 units up' },
        { id: 'B', html: '5 units down' },
        { id: 'C', html: '5 units left' },
        { id: 'D', html: '5 units right' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Adding +5 outside |x| increases every y-output by 5, shifting the graph up 5 units.',
        B: 'Shifting down 5 units would be y = |x| - 5.',
        C: 'Horizontal shifts modify x inside the absolute value bars (like y = |x + 5|); adding +5 outside shifts vertically.',
        D: 'Adding outside |x| changes y-values vertically, not x-values horizontally.'
      },
      explain: 'Adding +k outside the parent formula moves every output up k units; here +5 moves y = |x| up 5 units.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Direction of Vertical Shifts',
      prompt: 'If every point <span class="math">(x, y)</span> on a graph changes to <span class="math">(x, y - 4)</span>, which way did the graph move?',
      options: [
        { id: 'A', html: '4 units up' },
        { id: 'B', html: '4 units down' },
        { id: 'C', html: '4 units right' },
        { id: 'D', html: '4 units left' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Moving up would add 4 to y -> (x, y + 4).',
        B: 'Correct! Subtracting 4 from each y-coordinate moves every point 4 units downward.',
        C: 'Left/right shifts change the x-coordinate, not y.',
        D: 'Subtracting from y moves vertically down, not left.'
      },
      explain: 'Since y controls vertical height, y - 4 lowers every point by 4 units.'
    }
  },

  q12: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Absolute Value Shifts',
      prompt: 'How does <span class="math">y = |x - 5| + 2</span> shift from the parent graph <span class="math">y = |x|</span>?',
      options: [
        { id: 'A', html: 'Left 5, up 2' },
        { id: 'B', html: 'Right 5, up 2' },
        { id: 'C', html: 'Right 5, down 2' },
        { id: 'D', html: 'Left 2, up 5' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Remember inside |x - h| moves the opposite direction: x - 5 moves RIGHT 5, not left.',
        B: 'Correct! Inside (x - 5) shifts right 5; outside (+2) shifts up 2.',
        C: '+2 outside shifts up 2, not down.',
        D: '5 is inside (horizontal shift), and 2 is outside (vertical shift).'
      },
      explain: 'In y = |x - h| + k, h = +5 shifts right 5 and k = +2 shifts up 2.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Evaluating Absolute Value',
      prompt: 'Evaluate <span class="math">|-6| + 2</span>.',
      options: [
        { id: 'A', html: '<span class="math">-4</span>' },
        { id: 'B', html: '<span class="math">4</span>' },
        { id: 'C', html: '<span class="math">8</span>' },
        { id: 'D', html: '<span class="math">-8</span>' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: 'Absolute value turns -6 into +6 before adding 2.',
        B: 'Don’t forget |-6| is +6, not +2 or -6; +6 + 2 = 8.',
        C: 'Correct! |-6| = 6, and 6 + 2 = 8.',
        D: 'Absolute value represents distance from 0, which is non-negative: |-6| = 6.'
      },
      explain: 'Distance from zero is never negative, so |-6| = 6, giving 6 + 2 = 8.'
    }
  },

  q13: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Evaluating Linear Expressions at Negative Inputs',
      prompt: 'If <span class="math">f(x) = 2x - 7</span>, evaluate <span class="math">f(-4)</span>.',
      options: [
        { id: 'A', html: '<span class="math">1</span>' },
        { id: 'B', html: '<span class="math">-1</span>' },
        { id: 'C', html: '<span class="math">-15</span>' },
        { id: 'D', html: '<span class="math">15</span>' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: '2(-4) is -8, not +8.',
        B: 'Check -8 - 7: both are negative, so you combine them to -15, not -1.',
        C: 'Correct! 2(-4) - 7 = -8 - 7 = -15.',
        D: 'Paying careful attention to minus signs: -8 - 7 stays negative (-15).'
      },
      explain: 'Substitute x = -4 carefully: 2(-4) - 7 = -8 - 7 = -15.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Testing Inequality Boundary Symbols',
      prompt: 'Which inequality includes the boundary value <span class="math">x = -3</span>?',
      options: [
        { id: 'A', html: '<span class="math">x &lt; -3</span>' },
        { id: 'B', html: '<span class="math">x &le; -3</span>' },
        { id: 'C', html: '<span class="math">x &gt; -3</span>' },
        { id: 'D', html: '<span class="math">x &ne; -3</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'x < -3 means strictly less than -3, so -3 itself is excluded.',
        B: 'Correct! The bar under ≤ means "less than OR equal to," so x = -3 satisfies it.',
        C: 'x > -3 means strictly greater than -3, so -3 itself is excluded.',
        D: 'x ≠ -3 specifically forbids x = -3.'
      },
      explain: 'Only ≤ and ≥ include the boundary value itself because of the "or equal to" bar.'
    }
  },

  q14: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Solving a Two-Variable Inequality for y',
      prompt: 'Solve the linear inequality <span class="math">2y &lt; 4x - 6</span> for <span class="math">y</span>.',
      options: [
        { id: 'A', html: '<span class="math">y &lt; 2x - 3</span>' },
        { id: 'B', html: '<span class="math">y &gt; 2x - 3</span>' },
        { id: 'C', html: '<span class="math">y &lt; 2x - 6</span>' },
        { id: 'D', html: '<span class="math">y &lt; 4x - 3</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Dividing both sides by positive 2 gives y < 2x - 3 without flipping the symbol.',
        B: 'Only flip the inequality sign when dividing by a NEGATIVE number; +2 keeps <.',
        C: 'Make sure to divide BOTH 4x and -6 by 2 (-6 ÷ 2 = -3).',
        D: 'Make sure to divide 4x by 2 as well (4x ÷ 2 = 2x).'
      },
      explain: 'Divide every term by +2: (2y)/2 < (4x - 6)/2 gives y < 2x - 3.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Dashed vs. Solid Boundary Lines',
      prompt: 'When graphing <span class="math">y &lt; 2x - 3</span>, should the boundary line be <strong>dashed</strong> or <strong>solid</strong>, and where do you shade?',
      options: [
        { id: 'A', html: 'Solid line, shaded above' },
        { id: 'B', html: 'Dashed line, shaded above' },
        { id: 'C', html: 'Dashed line, shaded below' },
        { id: 'D', html: 'Solid line, shaded below' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: 'Neither matches: < uses a dashed line and "less than" shades below.',
        B: 'The line is dashed, but y < ... means smaller y-values (below the line), not above.',
        C: 'Correct! Strict < draws a dashed boundary line and shades below.',
        D: 'Solid lines are only for ≤ or ≥ (when the boundary is included).'
      },
      explain: '< (no equals bar) -> dashed line; y < ... (y is less) -> shade below the line.'
    }
  },

  q15: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Testing Points in a Linear Inequality',
      prompt: 'Which point satisfies the inequality <span class="math">y &ge; -2x + 3</span>?',
      options: [
        { id: 'A', html: '<span class="math">(0, 0)</span>' },
        { id: 'B', html: '<span class="math">(1, 0)</span>' },
        { id: 'C', html: '<span class="math">(2, 1)</span>' },
        { id: 'D', html: '<span class="math">(-1, 2)</span>' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: 'Plug in (0, 0): 0 ≥ -2(0) + 3 -> 0 ≥ 3, which is FALSE.',
        B: 'Plug in (1, 0): 0 ≥ -2(1) + 3 -> 0 ≥ 1, which is FALSE.',
        C: 'Correct! Plug in (2, 1): 1 ≥ -2(2) + 3 -> 1 ≥ -1, which is TRUE.',
        D: 'Plug in (-1, 2): 2 ≥ -2(-1) + 3 -> 2 ≥ 5, which is FALSE.'
      },
      explain: 'Substitute each (x, y) into y ≥ -2x + 3: for (2, 1), 1 ≥ -4 + 3 = -1 is true.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Testing the Origin (0, 0)',
      prompt: 'When you plug <span class="math">(0, 0)</span> into <span class="math">y &ge; -2x + 3</span>, what statement do you get?',
      options: [
        { id: 'A', html: '<span class="math">0 &ge; 3</span> (False)' },
        { id: 'B', html: '<span class="math">0 &ge; 3</span> (True)' },
        { id: 'C', html: '<span class="math">0 &ge; -2</span> (True)' },
        { id: 'D', html: '<span class="math">3 &ge; 0</span> (False)' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! -2(0) + 3 = 3, leaving 0 ≥ 3, which is false.',
        B: '0 is smaller than 3, so 0 ≥ 3 is a false statement.',
        C: '-2 multiplies x = 0 to give 0, leaving +3 on the right side.',
        D: 'Left side is y = 0 and right side is 3 -> 0 ≥ 3.'
      },
      explain: 'Setting x = 0 and y = 0 yields 0 ≥ -2(0) + 3, or 0 ≥ 3, which is false.'
    }
  }
};

  return MOD1_SCAFFOLDS;
})();

const MOD2_SCAFFOLDS = (() => {
// Algebra 1 Scaffolded Questions (Level 2 Medium Bridge & Level 1 Easy Foundation)
// Paired 1-to-1 with Module 2 Diagnostic Questions q1..q15
const MOD2_SCAFFOLDS = {
  q1: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Multi-Step Linear Equations',
      prompt: 'Solve for <span class="math">x</span>: <span class="math">3(x - 4) + 2 = 17</span>.',
      options: [
        { id: 'A', html: '<span class="math">x = 5</span>' },
        { id: 'B', html: '<span class="math">x = 7</span>' },
        { id: 'C', html: '<span class="math">x = 9</span>' },
        { id: 'D', html: '<span class="math">x = -9</span>' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: 'Distribute 3 to BOTH terms inside the parentheses: 3(x - 4) = 3x - 12, not 3x - 4.',
        B: 'Check your constants: -12 + 2 = -10, and 17 + 10 = 27 (27 ÷ 3 = 9, not 7).',
        C: 'Correct! 3x - 12 + 2 = 17 -> 3x - 10 = 17 -> 3x = 27 -> x = 9.',
        D: 'Adding 10 to 17 gives +27, so x is positive +9.'
      },
      explain: 'Distribute 3 to get 3x - 12 + 2 = 17, combine -12 + 2 = -10, add 10 to get 3x = 27, then divide by 3: x = 9.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Distributing a Negative Coefficient',
      prompt: 'Distribute and simplify: <span class="math">-2(x + 5)</span>.',
      options: [
        { id: 'A', html: '<span class="math">-2x + 5</span>' },
        { id: 'B', html: '<span class="math">-2x + 10</span>' },
        { id: 'C', html: '<span class="math">-2x - 10</span>' },
        { id: 'D', html: '<span class="math">2x - 10</span>' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: 'Multiply -2 by BOTH terms inside parentheses, including +5.',
        B: 'Negative times positive is negative: (-2)(+5) = -10, not +10.',
        C: 'Correct! (-2)(x) + (-2)(5) = -2x - 10.',
        D: '-2 times positive x is -2x, not +2x.'
      },
      explain: 'Multiply -2 by each term inside: -2·x = -2x and -2·5 = -10, giving -2x - 10.'
    }
  },

  q2: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Solving Linear Inequalities with Negatives',
      prompt: 'Solve the inequality: <span class="math">-3x + 4 &lt; 16</span>.',
      options: [
        { id: 'A', html: '<span class="math">x &lt; -4</span>' },
        { id: 'B', html: '<span class="math">x &gt; -4</span>' },
        { id: 'C', html: '<span class="math">x &gt; 4</span>' },
        { id: 'D', html: '<span class="math">x &lt; 4</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'You forgot to flip < to > when dividing both sides by -3!',
        B: 'Correct! Subtract 4 -> -3x < 12, then divide by -3 and flip < to >: x > -4.',
        C: '12 ÷ (-3) = -4, not +4.',
        D: 'Check both sign division (12 ÷ -3 = -4) and flipping the inequality symbol.'
      },
      explain: '-3x < 12. Dividing both sides by negative -3 reverses the sign: x > -4.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Inequality Sign Flip Rule',
      prompt: 'When solving <span class="math">-4x &ge; 20</span>, what must you do to the <span class="math">&ge;</span> sign in the final step?',
      options: [
        { id: 'A', html: 'Keep it as <span class="math">&ge;</span> because 20 is positive' },
        { id: 'B', html: 'Flip it to <span class="math">&le;</span> because you divide by <span class="math">-4</span>' },
        { id: 'C', html: 'Change it to <span class="math">=</span>' },
        { id: 'D', html: 'Change it to <span class="math">&gt;</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'What matters is the sign of the number you multiply or divide BOTH sides by (-4 is negative!).',
        B: 'Correct! Multiplying or dividing an inequality by a negative number flips the inequality direction.',
        C: 'Do not drop the inequality relationship unless checking boundary values.',
        D: '≥ flips to ≤ (keeping the "or equal to" bar).'
      },
      explain: 'Rule: whenever you multiply or divide both sides of an inequality by a negative number, reverse the inequality symbol.'
    }
  },

  q3: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Solving Literal Equations',
      prompt: 'Solve the literal equation <span class="math">V = 3h</span> for <span class="math">h</span>.',
      options: [
        { id: 'A', html: '<span class="math">h = 3V</span>' },
        { id: 'B', html: '<span class="math">h = V - 3</span>' },
        { id: 'C', html: '<span class="math">h = <span class="frac"><span>V</span><span>3</span></span></span>' },
        { id: 'D', html: '<span class="math">h = <span class="frac"><span>3</span><span>V</span></span></span>' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: 'Multiplying by 3 gives 3V = 9h instead of isolating h.',
        B: '3 is multiplied by h, not added to h, so use division instead of subtraction.',
        C: 'Correct! Undo multiplication by 3 by dividing both sides by 3: h = V/3.',
        D: 'V stays in the numerator when dividing both sides by 3.'
      },
      explain: 'Since 3 multiplies h, divide both sides by 3 to isolate h: h = V / 3.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Evaluating Fractional Coefficients',
      prompt: 'Evaluate <span class="math"><span class="frac"><span>1</span><span>3</span></span> &middot; 3<sup>2</sup></span>.',
      options: [
        { id: 'A', html: '<span class="math">1</span>' },
        { id: 'B', html: '<span class="math">2</span>' },
        { id: 'C', html: '<span class="math">3</span>' },
        { id: 'D', html: '<span class="math">9</span>' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: '3² is 9, not 3, so (1/3) · 9 = 3, not 1.',
        B: 'Remember 3² means 3 × 3 = 9, not 3 × 2 = 6.',
        C: 'Correct! 3² = 9, and (1/3) of 9 is 3.',
        D: 'Don’t forget to multiply by 1/3 after squaring 3.'
      },
      explain: 'Order of operations: evaluate exponent 3² = 9 first, then multiply (1/3) × 9 = 3.'
    }
  },

  q4: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Isolating Absolute Value Expressions',
      prompt: 'What is the first equation you get after isolating <span class="math">|x - 3|</span> in <span class="math">2|x - 3| + 4 = 14</span>?',
      options: [
        { id: 'A', html: '<span class="math">|x - 3| = 5</span>' },
        { id: 'B', html: '<span class="math">|x - 3| = 10</span>' },
        { id: 'C', html: '<span class="math">|2x - 6| = 14</span>' },
        { id: 'D', html: '<span class="math">|x - 3| = 9</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Subtract 4 to get 2|x - 3| = 10, then divide both sides by 2 -> |x - 3| = 5.',
        B: 'You subtracted 4 correctly, but still need to divide both sides by the coefficient 2.',
        C: 'Isolate the absolute value bars first before splitting into positive/negative cases.',
        D: 'After subtracting 4 (14 - 4 = 10), divide both sides by 2 to get 10 ÷ 2 = 5.'
      },
      explain: 'Treat |x - 3| like a single block: subtract 4 -> 2|x - 3| = 10, then divide by 2 -> |x - 3| = 5.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Splitting |u| = k into Two Cases',
      prompt: 'How many and which values satisfy <span class="math">|x| = 7</span>?',
      options: [
        { id: 'A', html: 'Only <span class="math">x = 7</span>' },
        { id: 'B', html: '<span class="math">x = 7</span> or <span class="math">x = -7</span>' },
        { id: 'C', html: 'No solution' },
        { id: 'D', html: 'Only <span class="math">x = -7</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Don’t forget negative 7 is also 7 units away from 0: |-7| = 7.',
        B: 'Correct! Both 7 and -7 have a distance of 7 from zero on the number line.',
        C: '|x| = k only has no solution when k is negative (like |x| = -7).',
        D: 'Positive 7 also satisfies |7| = 7.'
      },
      explain: 'Absolute value equations |x| = 7 split into two cases: x = +7 and x = -7.'
    }
  },

  q5: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Rewriting |u| ≤ k as a Compound Inequality',
      prompt: 'Which compound inequality is equivalent to <span class="math">|u| &le; 4</span>?',
      options: [
        { id: 'A', html: '<span class="math">-4 &le; u &le; 4</span>' },
        { id: 'B', html: '<span class="math">u &le; -4</span> OR <span class="math">u &ge; 4</span>' },
        { id: 'C', html: '<span class="math">0 &le; u &le; 4</span>' },
        { id: 'D', html: '<span class="math">u &le; 4</span> only' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Distance ≤ 4 means u is trapped between -4 and +4 ("less thAND"): -4 ≤ u ≤ 4.',
        B: 'That describes |u| ≥ 4 (outside -4 and 4), not |u| ≤ 4.',
        C: 'Negative values like u = -2 also have |-2| = 2 ≤ 4!',
        D: 'If u = -10, u ≤ 4 is true, yet |-10| = 10 is NOT ≤ 4.'
      },
      explain: '"Less thAND" (|u| ≤ 4) forms a single bounded interval between -4 and +4: -4 ≤ u ≤ 4.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Two-Step Linear Inequality',
      prompt: 'Solve for <span class="math">x</span>: <span class="math">2x - 6 &le; 4</span>.',
      options: [
        { id: 'A', html: '<span class="math">x &le; -1</span>' },
        { id: 'B', html: '<span class="math">x &le; 5</span>' },
        { id: 'C', html: '<span class="math">x &ge; 5</span>' },
        { id: 'D', html: '<span class="math">x &le; 10</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Add 6 to both sides (4 + 6 = 10), don’t subtract 6 from 4.',
        B: 'Correct! Add 6 -> 2x ≤ 10, then divide by +2 -> x ≤ 5.',
        C: 'Dividing by positive +2 keeps ≤ the same direction.',
        D: 'Remember to divide 10 by 2 as the final step.'
      },
      explain: 'Add 6 to both sides to get 2x ≤ 10, then divide by 2 to get x ≤ 5.'
    }
  },

  q6: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Clearing Fractions in Equations',
      prompt: 'Multiply every term of <span class="math">y = <span class="frac"><span>3</span><span>4</span></span>x + 2</span> by <span class="math">4</span> to eliminate the fraction.',
      options: [
        { id: 'A', html: '<span class="math">4y = 3x + 2</span>' },
        { id: 'B', html: '<span class="math">4y = 3x + 8</span>' },
        { id: 'C', html: '<span class="math">y = 3x + 8</span>' },
        { id: 'D', html: '<span class="math">4y = 12x + 8</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Don’t forget to multiply +2 by 4 as well: 4 · 2 = 8.',
        B: 'Correct! 4(y) = 4(3/4 x) + 4(2) simplifies cleanly to 4y = 3x + 8.',
        C: 'You must also multiply y on the left side by 4.',
        D: 'When multiplying (3/4)x by 4, the 4s cancel to leave 3x, not 12x.'
      },
      explain: 'Multiply EVERY term on both sides by the denominator 4: 4y = 3x + 8.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Recognizing Standard Form Ax + By = C',
      prompt: 'Which linear equation is written in integer <strong>Standard Form</strong> (<span class="math">Ax + By = C</span>, with <span class="math">A &ge; 0</span>)?',
      options: [
        { id: 'A', html: '<span class="math">y = 2x - 5</span>' },
        { id: 'B', html: '<span class="math">3x + 2y = 12</span>' },
        { id: 'C', html: '<span class="math">-2x + 5y = 10</span>' },
        { id: 'D', html: '<span class="math"><span class="frac"><span>1</span><span>2</span></span>x + y = 4</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'y = 2x - 5 is slope-intercept form (y = mx + b).',
        B: 'Correct! Both x and y are on the left with integer coefficients and A = 3 ≥ 0.',
        C: 'Standard convention avoids a negative leading coefficient A (multiply by -1 to get 2x - 5y = -10).',
        D: 'Integer Standard Form clears all fractions (no 1/2 allowed).'
      },
      explain: 'Standard Form places x and y together on the left using integers with a non-negative leading coefficient: 3x + 2y = 12.'
    }
  },

  q7: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Isolating y into Slope-Intercept Form',
      prompt: 'Rewrite <span class="math">2x + y = 9</span> in slope-intercept form (<span class="math">y = mx + b</span>).',
      options: [
        { id: 'A', html: '<span class="math">y = 2x + 9</span>' },
        { id: 'B', html: '<span class="math">y = -2x + 9</span>' },
        { id: 'C', html: '<span class="math">y = -2x - 9</span>' },
        { id: 'D', html: '<span class="math">y = 9x - 2</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Subtract 2x from both sides so its sign changes to -2x.',
        B: 'Correct! Subtracting 2x gives y = -2x + 9.',
        C: '+9 stayed on the right side, so its sign stays +9.',
        D: 'Keep x attached to its coefficient -2, not 9.'
      },
      explain: 'Subtract 2x from both sides to isolate y: y = -2x + 9.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Reading Slope and y-Intercept from y = mx + b',
      prompt: 'For <span class="math">y = 4x - 7</span>, identify the slope <span class="math">m</span> and y-intercept <span class="math">b</span>.',
      options: [
        { id: 'A', html: '<span class="math">m = 4, b = 7</span>' },
        { id: 'B', html: '<span class="math">m = 4, b = -7</span>' },
        { id: 'C', html: '<span class="math">m = -7, b = 4</span>' },
        { id: 'D', html: '<span class="math">m = 4x, b = -7</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Keep the minus sign with the y-intercept: b = -7.',
        B: 'Correct! In y = mx + b, m is the coefficient of x (4) and b is the constant (-7).',
        C: 'You swapped slope m and y-intercept b.',
        D: 'Slope is just the number 4 in front of x, without including the variable x.'
      },
      explain: 'Match y = 4x + (-7) to y = mx + b: slope m = 4 and y-intercept b = -7.'
    }
  },

  q8: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Calculating Slope Between Two Points',
      prompt: 'Find the slope of the line passing through <span class="math">(1, 4)</span> and <span class="math">(3, 10)</span>.',
      options: [
        { id: 'A', html: '<span class="math"><span class="frac"><span>1</span><span>3</span></span></span>' },
        { id: 'B', html: '<span class="math">3</span>' },
        { id: 'C', html: '<span class="math">6</span>' },
        { id: 'D', html: '<span class="math">2</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Be careful: slope is (change in y)/(change in x), not (change in x)/(change in y)!',
        B: 'Correct! m = (10 - 4)/(3 - 1) = 6/2 = 3.',
        C: '6 is only the rise (10 - 4); remember to divide by the run (3 - 1 = 2).',
        D: '2 is the run (3 - 1), not the slope rise/run.'
      },
      explain: 'Use m = (y₂ - y₁)/(x₂ - x₁) = (10 - 4)/(3 - 1) = 6 / 2 = 3.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Slope Formula',
      prompt: 'Which formula correctly computes the slope <span class="math">m</span> between <span class="math">(x<sub>1</sub>, y<sub>1</sub>)</span> and <span class="math">(x<sub>2</sub>, y<sub>2</sub>)</span>?',
      options: [
        { id: 'A', html: '<span class="math"><span class="frac"><span>x<sub>2</sub> - x<sub>1</sub></span><span>y<sub>2</sub> - y<sub>1</sub></span></span></span>' },
        { id: 'B', html: '<span class="math"><span class="frac"><span>y<sub>2</sub> - y<sub>1</sub></span><span>x<sub>2</sub> - x<sub>1</sub></span></span></span>' },
        { id: 'C', html: '<span class="math"><span class="frac"><span>y<sub>2</sub> + y<sub>1</sub></span><span>x<sub>2</sub> + x<sub>1</sub></span></span></span>' },
        { id: 'D', html: '<span class="math">(y<sub>2</sub> - y<sub>1</sub>)(x<sub>2</sub> - x<sub>1</sub>)</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'That is run/rise (upside down). Slope is always rise (y) over run (x).',
        B: 'Correct! Slope = vertical rise (y₂ - y₁) divided by horizontal run (x₂ - x₁).',
        C: 'Slope uses differences (subtraction), not sums.',
        D: 'Slope divides rise by run rather than multiplying them.'
      },
      explain: 'Slope equals Rise over Run: m = (y₂ - y₁) / (x₂ - x₁).'
    }
  },

  q9: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Rate of Change from Word Data',
      prompt: 'A cyclist is <span class="math">40</span> miles from home after <span class="math">1</span> hour and <span class="math">100</span> miles from home after <span class="math">4</span> hours at constant speed. What is the cyclist’s speed?',
      options: [
        { id: 'A', html: '<span class="math">15 mph</span>' },
        { id: 'B', html: '<span class="math">20 mph</span>' },
        { id: 'C', html: '<span class="math">30 mph</span>' },
        { id: 'D', html: '<span class="math">60 mph</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '100 ÷ 4 = 25 (doesn’t subtract initial 40 miles), or check (100 - 40)/(4 - 1).',
        B: 'Correct! (100 - 40) miles / (4 - 1) hours = 60 / 3 = 20 mph.',
        C: 'Divide 60 miles by 3 elapsed hours (4 - 1 = 3), not 2 hours.',
        D: '60 miles is the total distance gained in 3 hours; divide by 3 hours to get speed per hour.'
      },
      explain: 'Speed is the rate of change: (100 - 40) / (4 - 1) = 60 / 3 = 20 miles per hour.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Evaluating a Linear Word Model',
      prompt: 'Distance from home is modeled by <span class="math">d = 60t + 10</span> (<span class="math">t</span> in hours). What is the distance at <span class="math">t = 2</span> hours?',
      options: [
        { id: 'A', html: '<span class="math">70</span> miles' },
        { id: 'B', html: '<span class="math">120</span> miles' },
        { id: 'C', html: '<span class="math">130</span> miles' },
        { id: 'D', html: '<span class="math">140</span> miles' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: 'That uses t = 1 instead of t = 2 (60(1) + 10 = 70).',
        B: 'Don’t forget to add the starting distance +10 miles.',
        C: 'Correct! 60(2) + 10 = 120 + 10 = 130 miles.',
        D: 'Multiply 60 × 2 first before adding 10, rather than (60 + 10) × 2.'
      },
      explain: 'Substitute t = 2 into d = 60t + 10: d = 60(2) + 10 = 120 + 10 = 130.'
    }
  },

  q10: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Writing Point-Slope Form',
      prompt: 'Write the point-slope equation <span class="math">y - y<sub>1</sub> = m(x - x<sub>1</sub>)</span> for a line with slope <span class="math">2</span> passing through <span class="math">(4, -1)</span>.',
      options: [
        { id: 'A', html: '<span class="math">y - 1 = 2(x - 4)</span>' },
        { id: 'B', html: '<span class="math">y + 1 = 2(x - 4)</span>' },
        { id: 'C', html: '<span class="math">y - 4 = 2(x + 1)</span>' },
        { id: 'D', html: '<span class="math">y + 1 = 2(x + 4)</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Subtracting negative y₁ = -1 gives y - (-1) = y + 1, not y - 1.',
        B: 'Correct! y - (-1) = 2(x - 4) simplifies to y + 1 = 2(x - 4).',
        C: 'Be careful not to swap x₁ = 4 and y₁ = -1.',
        D: 'Since x₁ = +4, x - 4 stays subtraction.'
      },
      explain: 'Plug x₁ = 4, y₁ = -1, m = 2 into y - y₁ = m(x - x₁): y - (-1) = 2(x - 4) -> y + 1 = 2(x - 4).'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Subtracting a Negative Coordinate',
      prompt: 'When substituting <span class="math">x<sub>1</sub> = -5</span> into <span class="math">(x - x<sub>1</sub>)</span>, how does <span class="math">x - (-5)</span> simplify?',
      options: [
        { id: 'A', html: '<span class="math">x - 5</span>' },
        { id: 'B', html: '<span class="math">x + 5</span>' },
        { id: 'C', html: '<span class="math">-5x</span>' },
        { id: 'D', html: '<span class="math">5 - x</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Subtracting a negative flips to addition, so it does not stay x - 5.',
        B: 'Correct! Two minus signs together (- (-5)) become +5 -> x + 5.',
        C: 'Subtraction does not become multiplication.',
        D: 'x stays first and positive: x + 5.'
      },
      explain: 'Subtracting a negative is the same as adding: x - (-5) = x + 5.'
    }
  },

  q11: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Parallel Lines and System Solutions',
      prompt: 'Consider the system <span class="math">y = 3x + 1</span> and <span class="math">y = 3x - 4</span>. How many solutions does it have?',
      options: [
        { id: 'A', html: 'One solution because both have slope <span class="math">3</span>' },
        { id: 'B', html: 'No solutions because the lines are parallel and never meet' },
        { id: 'C', html: 'Infinitely many solutions' },
        { id: 'D', html: 'Two solutions at the y-intercepts' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Same slope with DIFFERENT y-intercepts creates parallel lines that never intersect.',
        B: 'Correct! Both lines have slope 3 (parallel) but different y-intercepts (+1 vs -4), so they never cross -> no solution.',
        C: 'Infinitely many solutions happen only when both slope AND y-intercept are identical (same line).',
        D: 'Straight lines never intersect each other at two points unless they are the exact same line.'
      },
      explain: 'Same slope (3) + different y-intercepts (1 ≠ -4) = parallel lines = no intersection = 0 solutions.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Graphical Meaning of System Solutions',
      prompt: 'On a graph, what represents the solution to a system of two linear equations?',
      options: [
        { id: 'A', html: 'The x-intercepts of both lines' },
        { id: 'B', html: 'The point <span class="math">(x, y)</span> where the two lines intersect' },
        { id: 'C', html: 'The y-intercept of the steeper line' },
        { id: 'D', html: 'The midpoint between the axes' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'x-intercepts satisfy y = 0 for one line, not necessarily the other line.',
        B: 'Correct! Any point where both lines cross satisfies BOTH equations simultaneously.',
        C: 'A y-intercept belongs to one line unless both happen to cross there.',
        D: 'A solution must lie on both lines, i.e. their intersection.'
      },
      explain: 'A point is a solution to both equations if and only if it lies on both lines (their intersection).'
    }
  },

  q12: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Substitution Setup Step',
      prompt: 'When solving <span class="math">2x - 3y = 14</span> and <span class="math">y = x + 2</span> by substitution, what equation do you get after substituting for <span class="math">y</span>?',
      options: [
        { id: 'A', html: '<span class="math">2x - 3x + 2 = 14</span>' },
        { id: 'B', html: '<span class="math">2x - 3(x + 2) = 14</span>' },
        { id: 'C', html: '<span class="math">2(x + 2) - 3y = 14</span>' },
        { id: 'D', html: '<span class="math">2x + 3(x + 2) = 14</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Always wrap (x + 2) in parentheses so -3 distributes to +2 as well!',
        B: 'Correct! Replace y with (x + 2) inside parentheses: 2x - 3(x + 2) = 14.',
        C: 'You replaced x instead of y!',
        D: 'Keep the minus sign in front of 3: 2x - 3(x + 2) = 14.'
      },
      explain: 'Substitute the entire expression (x + 2) in place of y using parentheses: 2x - 3(x + 2) = 14.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Back-Substituting a Found Variable',
      prompt: 'If you know <span class="math">x = 5</span> and <span class="math">y = 2x - 3</span>, find <span class="math">y</span>.',
      options: [
        { id: 'A', html: '<span class="math">4</span>' },
        { id: 'B', html: '<span class="math">7</span>' },
        { id: 'C', html: '<span class="math">13</span>' },
        { id: 'D', html: '<span class="math">22</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '(5 - 3) × 2 = 4, but order of operations multiplies 2 × 5 first!',
        B: 'Correct! y = 2(5) - 3 = 10 - 3 = 7.',
        C: 'Subtract 3 instead of adding 3: 10 - 3 = 7.',
        D: 'Make sure 2x means 2 × 5 = 10, not placing digits together as 25.'
      },
      explain: 'Plug x = 5 into y = 2x - 3: y = 2(5) - 3 = 10 - 3 = 7.'
    }
  },

  q13: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Choosing a Multiplier for Elimination',
      prompt: 'In the system <span class="math">2x + 6y = 10</span> and <span class="math">3x - 2y = 8</span>, which step immediately eliminates <span class="math">y</span> when added?',
      options: [
        { id: 'A', html: 'Multiply the second equation by <span class="math">3</span> so <span class="math">+6y</span> and <span class="math">-6y</span> cancel' },
        { id: 'B', html: 'Multiply the second equation by <span class="math">2</span>' },
        { id: 'C', html: 'Add the two equations as they are without multiplying' },
        { id: 'D', html: 'Multiply the first equation by <span class="math">3</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! 3(-2y) = -6y, which cancels +6y in the first equation when added.',
        B: '2(-2y) = -4y, which does not cancel +6y.',
        C: 'Adding directly gives +6y + (-2y) = +4y, so y is not eliminated.',
        D: 'Multiplying the top by 3 gives +18y, which won’t match -2y.'
      },
      explain: 'Multiply 3x - 2y = 8 by 3 to get 9x - 6y = 24; then +6y and -6y cancel upon addition.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Adding Equations to Eliminate Opposites',
      prompt: 'Add the two equations together: <span class="math">(4x + 5y = 14)</span> and <span class="math">(2x - 5y = 4)</span>.',
      options: [
        { id: 'A', html: '<span class="math">6x = 18</span>' },
        { id: 'B', html: '<span class="math">6x + 10y = 18</span>' },
        { id: 'C', html: '<span class="math">2x = 10</span>' },
        { id: 'D', html: '<span class="math">6x = 10</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! 4x + 2x = 6x, +5y + (-5y) = 0, and 14 + 4 = 18 -> 6x = 18.',
        B: '+5y and -5y are opposites, so they cancel to 0 rather than 10y.',
        C: 'You subtracted the equations instead of adding them.',
        D: 'Add the right sides too: 14 + 4 = 18.'
      },
      explain: 'Add column by column: (4x + 2x) + (5y - 5y) = 14 + 4 -> 6x = 18 (x = 3).'
    }
  },

  q14: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Rewriting Linear Inequalities into Boundary Form',
      prompt: 'Rewrite <span class="math">x + y &le; 2</span> in slope-intercept inequality form (<span class="math">y</span> isolated on the left).',
      options: [
        { id: 'A', html: '<span class="math">y &le; x + 2</span>' },
        { id: 'B', html: '<span class="math">y &le; -x + 2</span>' },
        { id: 'C', html: '<span class="math">y &ge; -x + 2</span>' },
        { id: 'D', html: '<span class="math">y &le; x - 2</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Subtracting x from both sides makes it -x on the right.',
        B: 'Correct! Subtract x from both sides -> y ≤ -x + 2 (keep ≤ since we did not multiply/divide by a negative).',
        C: 'Only flip the inequality symbol when multiplying or dividing by a negative, not when subtracting.',
        D: '2 stays positive and x becomes negative.'
      },
      explain: 'Subtract x from both sides: y ≤ -x + 2 (solid line, slope -1, y-intercept 2, shaded below).'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Graphing Horizontal Inequalities (y > k)',
      prompt: 'How do you graph the single inequality <span class="math">y &gt; -1</span>?',
      options: [
        { id: 'A', html: 'Solid horizontal line at <span class="math">y = -1</span>, shaded above' },
        { id: 'B', html: 'Dashed horizontal line at <span class="math">y = -1</span>, shaded above' },
        { id: 'C', html: 'Dashed vertical line at <span class="math">x = -1</span>, shaded right' },
        { id: 'D', html: 'Dashed horizontal line at <span class="math">y = -1</span>, shaded below' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '> has no equals bar, so the line must be dashed.',
        B: 'Correct! y = -1 is horizontal; > uses a dashed line and shades above (greater y-values).',
        C: 'Vertical lines have equations x = c, whereas y = -1 is horizontal.',
        D: 'y > -1 means y-values larger than -1, which lie above the line.'
      },
      explain: 'y = -1 is a horizontal line; strict > makes it dashed and shaded upward.'
    }
  },

  q15: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Solving 2×2 Sum-and-Difference Systems',
      prompt: 'Solve the 2×2 system: <span class="math">x + y = 7</span> and <span class="math">x - y = 3</span>.',
      options: [
        { id: 'A', html: '<span class="math">(5, 2)</span>' },
        { id: 'B', html: '<span class="math">(2, 5)</span>' },
        { id: 'C', html: '<span class="math">(4, 3)</span>' },
        { id: 'D', html: '<span class="math">(6, 1)</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Add the equations: 2x = 10 -> x = 5, then 5 + y = 7 -> y = 2.',
        B: 'Check x - y: 2 - 5 = -3, not +3.',
        C: 'Check x - y: 4 - 3 = 1, not 3.',
        D: 'Check x - y: 6 - 1 = 5, not 3.'
      },
      explain: 'Adding (x + y = 7) + (x - y = 3) eliminates y: 2x = 10 -> x = 5 -> y = 2.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Checking a Solution Triple by Substitution',
      prompt: 'Does the ordered triple <span class="math">(2, 1, 3)</span> satisfy <span class="math">x + y + z = 6</span>?',
      options: [
        { id: 'A', html: 'Yes, because <span class="math">2 + 1 + 3 = 6</span>' },
        { id: 'B', html: 'No, because <span class="math">2 + 1 + 3 = 5</span>' },
        { id: 'C', html: 'No, because <span class="math">2 &middot; 1 &middot; 3 = 6</span>' },
        { id: 'D', html: 'Only if <span class="math">z = 0</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Substituting x = 2, y = 1, z = 3 gives 2 + 1 + 3 = 6, which matches.',
        B: 'Re-add carefully: 2 + 1 = 3, plus 3 = 6.',
        C: 'The equation adds x + y + z, and 2 + 1 + 3 equals 6 cleanly.',
        D: 'With z = 3, the sum already equals 6.'
      },
      explain: 'Substitute x = 2, y = 1, z = 3 directly: 2 + 1 + 3 = 6.'
    }
  }
};

  return MOD2_SCAFFOLDS;
})();

const MOD3_SCAFFOLDS = (() => {
// Algebra 1 Scaffolded Questions (Level 2 Medium Bridge & Level 1 Easy Foundation)
// Paired 1-to-1 with Module 3 Diagnostic Questions q1..q15
const MOD3_SCAFFOLDS = {
  q1: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Direction of Opening (Max vs. Min)',
      prompt: 'Which quadratic function opens <strong>downward</strong> (giving it a <strong>maximum</strong> point)?',
      options: [
        { id: 'A', html: '<span class="math">y = 2x<sup>2</sup> - 5x + 1</span>' },
        { id: 'B', html: '<span class="math">y = -3x<sup>2</sup> + 4x - 2</span>' },
        { id: 'C', html: '<span class="math">y = (x - 4)<sup>2</sup> - 7</span>' },
        { id: 'D', html: '<span class="math">y = 0.5x<sup>2</sup> + 3</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Leading coefficient a = +2 > 0 opens upward (minimum), not downward.',
        B: 'Correct! Leading coefficient a = -3 < 0 makes the parabola open downward with a peak (maximum).',
        C: 'Leading coefficient outside (x - 4)² is +1 > 0, so it opens upward.',
        D: 'Leading coefficient a = +0.5 > 0 is positive, so it opens upward.'
      },
      explain: 'Look at the coefficient a in front of x² (or (x - h)²): a < 0 opens downward and creates a maximum.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Meaning of Leading Coefficient Sign (a < 0)',
      prompt: 'In <span class="math">y = ax<sup>2</sup> + bx + c</span>, what happens to the parabola when <span class="math">a &lt; 0</span>?',
      options: [
        { id: 'A', html: 'It opens upward and has a minimum' },
        { id: 'B', html: 'It opens downward and has a maximum' },
        { id: 'C', html: 'It becomes a straight horizontal line' },
        { id: 'D', html: 'It always passes through <span class="math">(0, 0)</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Opening upward with a minimum occurs when a > 0 (positive).',
        B: 'Correct! A negative a value flips the U-shape upside down, making the vertex a maximum.',
        C: 'It only loses its curve if a = 0, not when a < 0.',
        D: 'The y-intercept is (0, c), which depends on c, not the sign of a.'
      },
      explain: 'Think of negative a as a frown: opens downward with a highest point (maximum) at the vertex.'
    }
  },

  q2: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Computing Average Rate of Change',
      prompt: 'Find the <strong>average rate of change</strong> of <span class="math">f(x) = x<sup>2</sup></span> over the interval <span class="math">[1, 4]</span>.',
      options: [
        { id: 'A', html: '<span class="math">3</span>' },
        { id: 'B', html: '<span class="math">5</span>' },
        { id: 'C', html: '<span class="math">15</span>' },
        { id: 'D', html: '<span class="math">4</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '3 is the denominator (4 - 1); divide f(4) - f(1) = 15 by 3.',
        B: 'Correct! f(1) = 1 and f(4) = 16, so (16 - 1) / (4 - 1) = 15 / 3 = 5.',
        C: '15 is only the total change in y (16 - 1); still divide by (4 - 1 = 3).',
        D: 'Compute (f(4) - f(1)) / (4 - 1) = (16 - 1)/3 = 5.'
      },
      explain: 'Average rate of change = (f(4) - f(1)) / (4 - 1) = (16 - 1) / 3 = 5.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Average Rate of Change Formula',
      prompt: 'Which expression gives the <strong>average rate of change</strong> of <span class="math">f(x)</span> from <span class="math">x = a</span> to <span class="math">x = b</span>?',
      options: [
        { id: 'A', html: '<span class="math"><span class="frac"><span>b - a</span><span>f(b) - f(a)</span></span></span>' },
        { id: 'B', html: '<span class="math"><span class="frac"><span>f(b) - f(a)</span><span>b - a</span></span></span>' },
        { id: 'C', html: '<span class="math">f(b) + f(a)</span>' },
        { id: 'D', html: '<span class="math"><span class="frac"><span>f(b)</span><span>b</span></span></span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'That puts Δx on top instead of Δy (upside down).',
        B: 'Correct! Average rate of change is the secant slope: change in output divided by change in input.',
        C: 'You must find a slope (ratio of differences), not just add outputs.',
        D: 'Both endpoints a and b are needed to compute change over [a, b].'
      },
      explain: 'Average rate of change over [a, b] is simply the slope between (a, f(a)) and (b, f(b)): (f(b) - f(a)) / (b - a).'
    }
  },

  q3: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Finding Axis of Symmetry from x-Intercepts',
      prompt: 'A parabola crosses the x-axis at <span class="math">x = -3</span> and <span class="math">x = 7</span>. What is its <strong>axis of symmetry</strong>?',
      options: [
        { id: 'A', html: '<span class="math">x = 5</span>' },
        { id: 'B', html: '<span class="math">x = 2</span>' },
        { id: 'C', html: '<span class="math">x = -2</span>' },
        { id: 'D', html: '<span class="math">x = 4</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '7 - (-3) = 10 -> 10/2 = 5 is the half-distance, whereas midpoint ADDS (-3 + 7)/2 = 2.',
        B: 'Correct! The axis of symmetry sits halfway between the intercepts: x = (-3 + 7)/2 = 2.',
        C: '-3 + 7 = +4 (not -4), so dividing by 2 gives +2.',
        D: 'Remember to divide the sum (-3 + 7 = 4) by 2 to get the midpoint.'
      },
      explain: 'Because parabolas are symmetric, the axis of symmetry is the midpoint of its two x-intercepts: x = (-3 + 7)/2 = 2.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Midpoint (Average) of Two Numbers',
      prompt: 'What number lies <strong>exactly halfway</strong> between <span class="math">-4</span> and <span class="math">6</span> on a number line?',
      options: [
        { id: 'A', html: '<span class="math">-1</span>' },
        { id: 'B', html: '<span class="math">1</span>' },
        { id: 'C', html: '<span class="math">2</span>' },
        { id: 'D', html: '<span class="math">5</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '-4 + 6 = +2, and +2 ÷ 2 = +1 (not -1).',
        B: 'Correct! (-4 + 6) / 2 = 2 / 2 = 1 (which is 5 units away from both -4 and 6).',
        C: '2 is the sum (-4 + 6); divide by 2 to find the halfway average.',
        D: '5 is half the distance between them, not the midpoint coordinate itself.'
      },
      explain: 'Average the two numbers: (-4 + 6) / 2 = 2 / 2 = 1.'
    }
  },

  q4: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Converting Vertex Form to Standard Form',
      prompt: 'Rewrite <span class="math">y = 2(x - 1)<sup>2</sup> + 3</span> in standard form <span class="math">y = ax<sup>2</sup> + bx + c</span>.',
      options: [
        { id: 'A', html: '<span class="math">y = 2x<sup>2</sup> + 5</span>' },
        { id: 'B', html: '<span class="math">y = 2x<sup>2</sup> - 4x + 5</span>' },
        { id: 'C', html: '<span class="math">y = 2x<sup>2</sup> - 2x + 4</span>' },
        { id: 'D', html: '<span class="math">y = 2x<sup>2</sup> - 4x + 4</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Careful: (x - 1)² = x² - 2x + 1, not x² + 1! Do not forget the middle -2x term.',
        B: 'Correct! 2(x² - 2x + 1) + 3 = 2x² - 4x + 2 + 3 = 2x² - 4x + 5.',
        C: 'Make sure 2 multiplies ALL three terms inside (x² - 2x + 1): 2(-2x) = -4x and 2(1) + 3 = 5.',
        D: '2(1) + 3 = 2 + 3 = 5, not 4.'
      },
      explain: 'Expand (x - 1)² first to get x² - 2x + 1, multiply by 2 (2x² - 4x + 2), then add 3: 2x² - 4x + 5.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Squaring a Binomial (FOIL)',
      prompt: 'Expand <span class="math">(x - 4)<sup>2</sup></span> completely.',
      options: [
        { id: 'A', html: '<span class="math">x<sup>2</sup> - 16</span>' },
        { id: 'B', html: '<span class="math">x<sup>2</sup> + 16</span>' },
        { id: 'C', html: '<span class="math">x<sup>2</sup> - 8x + 16</span>' },
        { id: 'D', html: '<span class="math">x<sup>2</sup> - 4x + 16</span>' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: '(x - 4)² means (x - 4)(x - 4), which includes -4x - 4x in the middle and (-4)(-4) = +16.',
        B: 'Do not forget the middle term -8x from multiplying Outer and Inner terms!',
        C: 'Correct! (x - 4)(x - 4) = x² - 4x - 4x + 16 = x² - 8x + 16.',
        D: 'There are TWO -4x terms (Outer and Inner), making -8x.'
      },
      explain: 'Write (x - 4)² as (x - 4)(x - 4) and use FOIL: x² - 4x - 4x + 16 = x² - 8x + 16.'
    }
  },

  q5: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Vertex x-Coordinate Formula (-b / 2a)',
      prompt: 'Find the x-coordinate of the vertex for <span class="math">y = 2x<sup>2</sup> - 12x + 7</span>.',
      options: [
        { id: 'A', html: '<span class="math">x = -3</span>' },
        { id: 'B', html: '<span class="math">x = 3</span>' },
        { id: 'C', html: '<span class="math">x = 6</span>' },
        { id: 'D', html: '<span class="math">x = -6</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Since b = -12, -b = -(-12) = +12, giving +12 / 4 = +3.',
        B: 'Correct! h = -b / (2a) = -(-12) / (2·2) = 12 / 4 = 3.',
        C: 'Divide by 2a = 4, not by a = 2.',
        D: 'Both sign (-(-12) = +12) and denominator (2a = 4) matter -> +3.'
      },
      explain: 'Use x = -b / (2a) with a = 2, b = -12: x = 12 / (2 · 2) = 12 / 4 = 3.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Identifying Quadratic Parameters a, b, c',
      prompt: 'In the quadratic equation <span class="math">y = 3x<sup>2</sup> - 18x + 20</span>, what are <span class="math">a</span>, <span class="math">b</span>, and <span class="math">c</span>?',
      options: [
        { id: 'A', html: '<span class="math">a = 3, b = 18, c = 20</span>' },
        { id: 'B', html: '<span class="math">a = 3, b = -18, c = 20</span>' },
        { id: 'C', html: '<span class="math">a = 3x<sup>2</sup>, b = -18x, c = 20</span>' },
        { id: 'D', html: '<span class="math">a = 20, b = -18, c = 3</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Keep the minus sign attached to b: b = -18.',
        B: 'Correct! a = 3 (x² coeff), b = -18 (x coeff), c = 20 (constant).',
        C: 'Parameters a, b, and c are strictly the numerical coefficients, without variables.',
        D: 'Order matters: a belongs to x², not the constant term.'
      },
      explain: 'Match ax² + bx + c directly to 3x² + (-18)x + 20: a = 3, b = -18, c = 20.'
    }
  },

  q6: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Zero Product Property with Binomials',
      prompt: 'Solve using the Zero Product Property: <span class="math">(2x + 3)(x - 5) = 0</span>.',
      options: [
        { id: 'A', html: '<span class="math">x = <span class="frac"><span>3</span><span>2</span></span>, x = -5</span>' },
        { id: 'B', html: '<span class="math">x = -<span class="frac"><span>3</span><span>2</span></span>, x = 5</span>' },
        { id: 'C', html: '<span class="math">x = -3, x = 5</span>' },
        { id: 'D', html: '<span class="math">x = -<span class="frac"><span>2</span><span>3</span></span>, x = 5</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Both signs are backwards: solve 2x + 3 = 0 -> x = -3/2, and x - 5 = 0 -> x = +5.',
        B: 'Correct! Setting 2x + 3 = 0 gives x = -3/2, and setting x - 5 = 0 gives x = 5.',
        C: 'Don’t forget to divide by 2 when solving 2x + 3 = 0.',
        D: '2x = -3 divides by 2 to give -3/2, not -2/3.'
      },
      explain: 'Set each factor equal to 0: 2x + 3 = 0 -> x = -3/2, and x - 5 = 0 -> x = 5.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Factoring Simple Trinomials (a = 1)',
      prompt: 'Factor the quadratic expression: <span class="math">x<sup>2</sup> - 5x + 6</span>.',
      options: [
        { id: 'A', html: '<span class="math">(x - 6)(x + 1)</span>' },
        { id: 'B', html: '<span class="math">(x - 2)(x - 3)</span>' },
        { id: 'C', html: '<span class="math">(x + 2)(x + 3)</span>' },
        { id: 'D', html: '<span class="math">(x + 2)(x - 3)</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '(-6)(+1) = -6, not +6!',
        B: 'Correct! (-2) × (-3) = +6 and (-2) + (-3) = -5.',
        C: '(+2) + (+3) = +5, but the middle term is -5x.',
        D: '(+2)(-3) = -6, whereas the constant term is +6.'
      },
      explain: 'Find two numbers multiplying to +6 and adding to -5: -2 and -3 -> (x - 2)(x - 3).'
    }
  },

  q7: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Factoring Out the Full GCF First',
      prompt: 'Factor out the <strong>Greatest Common Factor (GCF)</strong> from <span class="math">6x<sup>3</sup> + 9x<sup>2</sup> - 15x</span>.',
      options: [
        { id: 'A', html: '<span class="math">3(2x<sup>3</sup> + 3x<sup>2</sup> - 5x)</span>' },
        { id: 'B', html: '<span class="math">3x(2x<sup>2</sup> + 3x - 5)</span>' },
        { id: 'C', html: '<span class="math">x(6x<sup>2</sup> + 9x - 15)</span>' },
        { id: 'D', html: '<span class="math">6x(x<sup>2</sup> + 3x - 5)</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Every term also contains x, so pull out x along with 3 (GCF = 3x).',
        B: 'Correct! The GCF of 6x³, 9x², and 15x is 3x, leaving 2x² + 3x - 5 inside.',
        C: 'The numbers 6, 9, and 15 still share a common factor of 3.',
        D: '6 does not divide 9 or 15 evenly.'
      },
      explain: 'Pull out both the number GCF (3) and lowest variable power (x): 3x(2x² + 3x - 5).'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Finding Monomial GCF',
      prompt: 'What is the Greatest Common Factor (GCF) of <span class="math">12x<sup>2</sup></span> and <span class="math">18x</span>?',
      options: [
        { id: 'A', html: '<span class="math">3x</span>' },
        { id: 'B', html: '<span class="math">6</span>' },
        { id: 'C', html: '<span class="math">6x</span>' },
        { id: 'D', html: '<span class="math">12x</span>' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: '3 divides both 12 and 18, but 6 is larger (greatest!).',
        B: 'Both terms also share an x factor.',
        C: 'Correct! GCF(12, 18) = 6 and lowest x power is x¹, giving 6x.',
        D: '12 does not divide 18 evenly.'
      },
      explain: 'Greatest number dividing 12 and 18 is 6; lowest x power shared is x -> GCF = 6x.'
    }
  },

  q8: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Simplifying Radicals',
      prompt: 'Write <span class="math">&radic;48</span> in <strong>simplest radical form</strong>.',
      options: [
        { id: 'A', html: '<span class="math">2&radic;12</span>' },
        { id: 'B', html: '<span class="math">4&radic;3</span>' },
        { id: 'C', html: '<span class="math">3&radic;4</span>' },
        { id: 'D', html: '<span class="math">16&radic;3</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '√12 can still be simplified further (12 = 4 × 3); look for the LARGEST perfect square factor of 48.',
        B: 'Correct! 48 = 16 × 3, and √16 = 4, leaving 4√3.',
        C: '16 is the perfect square (whose root is 4), not 3.',
        D: 'Remember to take the square root of 16 (√16 = 4) when bringing it outside!'
      },
      explain: 'Split 48 using its largest perfect square factor 16: √48 = √(16 · 3) = 4√3.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Solving x² = k by Square Roots',
      prompt: 'Solve for all real solutions: <span class="math">x<sup>2</sup> = 36</span>.',
      options: [
        { id: 'A', html: '<span class="math">x = 6</span> only' },
        { id: 'B', html: '<span class="math">x = &plusmn;6</span>' },
        { id: 'C', html: '<span class="math">x = &plusmn;18</span>' },
        { id: 'D', html: '<span class="math">x = 6</span> or <span class="math">x = 18</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Remember (-6)² = 36 too! Taking √ of both sides always introduces ±.',
        B: 'Correct! Both +6 and -6 square to 36 -> x = ±6.',
        C: 'Square root of 36 is 6 (since 6 × 6 = 36), not 36 ÷ 2.',
        D: 'Do not divide 36 by 2; find the number that multiplies by itself to make 36.'
      },
      explain: 'Take square roots on both sides and include ±: x = ±√36 = ±6.'
    }
  },

  q9: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Finding c to Complete the Square',
      prompt: 'What constant <span class="math">c</span> completes the square to turn <span class="math">x<sup>2</sup> - 10x + c</span> into a perfect square trinomial?',
      options: [
        { id: 'A', html: '<span class="math">10</span>' },
        { id: 'B', html: '<span class="math">25</span>' },
        { id: 'C', html: '<span class="math">-25</span>' },
        { id: 'D', html: '<span class="math">100</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'You must square half of b: (-10 / 2)² = (-5)² = 25.',
        B: 'Correct! Half of -10 is -5, and (-5)² = +25, forming (x - 5)².',
        C: 'Squaring a negative always gives a POSITIVE constant: (-5)² = +25.',
        D: 'Take HALF of -10 BEFORE squaring: (-10/2)² = 25, not (-10)².'
      },
      explain: 'Take (b / 2)² = (-10 / 2)² = (-5)² = 25.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Solving Perfect Square Equations (x - h)² = k',
      prompt: 'Solve for <span class="math">x</span>: <span class="math">(x - 3)<sup>2</sup> = 25</span>.',
      options: [
        { id: 'A', html: '<span class="math">x = 8</span> only' },
        { id: 'B', html: '<span class="math">x = 8</span> or <span class="math">x = -2</span>' },
        { id: 'C', html: '<span class="math">x = -8</span> or <span class="math">x = 2</span>' },
        { id: 'D', html: '<span class="math">x = 28</span> or <span class="math">x = -22</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Taking √25 gives BOTH +5 and -5, yielding two answers!',
        B: 'Correct! x - 3 = ±5 -> x = 3 + 5 = 8 and x = 3 - 5 = -2.',
        C: 'When solving x - 3 = ±5, add +3 to ±5: 3 + 5 = 8 and 3 - 5 = -2.',
        D: 'Take the square root of 25 (√25 = 5) before adding 3!'
      },
      explain: 'Take square roots: x - 3 = ±5. Adding 3 gives x = 3 + 5 = 8 and x = 3 - 5 = -2.'
    }
  },

  q10: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Evaluating the Discriminant b² - 4ac',
      prompt: 'Compute the discriminant <span class="math">b<sup>2</sup> - 4ac</span> of <span class="math">x<sup>2</sup> - 4x + 5 = 0</span> and determine the number of real solutions.',
      options: [
        { id: 'A', html: '<span class="math">36</span>; 2 real solutions' },
        { id: 'B', html: '<span class="math">-4</span>; 0 real solutions' },
        { id: 'C', html: '<span class="math">-36</span>; 0 real solutions' },
        { id: 'D', html: '<span class="math">0</span>; 1 real solution' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Subtract 4ac from b² rather than adding: 16 - 20 = -4.',
        B: 'Correct! (-4)² - 4(1)(5) = 16 - 20 = -4 < 0 -> 0 real solutions.',
        C: '(-4)² is +16, not -16!',
        D: '16 - 20 = -4, not 0.'
      },
      explain: 'With a = 1, b = -4, c = 5: b² - 4ac = (-4)² - 4(1)(5) = 16 - 20 = -4 (negative -> 0 real solutions).'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Discriminant Formula',
      prompt: 'Which expression is the <strong>discriminant</strong> inside the Quadratic Formula?',
      options: [
        { id: 'A', html: '<span class="math">-<span class="frac"><span>b</span><span>2a</span></span></span>' },
        { id: 'B', html: '<span class="math">b<sup>2</sup> - 4ac</span>' },
        { id: 'C', html: '<span class="math">b<sup>2</sup> + 4ac</span>' },
        { id: 'D', html: '<span class="math">4ac - b<sup>2</sup></span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '-b / (2a) finds the vertex x-coordinate, not the discriminant.',
        B: 'Correct! b² - 4ac is the expression under the square root sign that classifies real vs. complex roots.',
        C: 'It uses subtraction (-4ac), not addition.',
        D: 'Order is b² first minus 4ac, not the reverse.'
      },
      explain: 'In x = [-b ± √(b² - 4ac)] / (2a), the discriminant is b² - 4ac.'
    }
  },

  q11: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Finding the Center x-Value of a Parabola Table',
      prompt: 'To build a symmetric 5-point table for <span class="math">f(x) = 2x<sup>2</sup> + 8x - 3</span>, which <span class="math">x</span>-value goes in the <strong>middle row</strong> (the vertex)?',
      options: [
        { id: 'A', html: '<span class="math">x = 2</span>' },
        { id: 'B', html: '<span class="math">x = -2</span>' },
        { id: 'C', html: '<span class="math">x = -4</span>' },
        { id: 'D', html: '<span class="math">x = 0</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Watch the minus sign in h = -b / (2a): -(8)/(2·2) = -2.',
        B: 'Correct! h = -8 / (2·2) = -8 / 4 = -2.',
        C: 'Divide -b by 2a = 4, not a = 2.',
        D: 'A parabola table centers at the vertex x = -b/(2a), not always at x = 0.'
      },
      explain: 'Find the vertex x-coordinate first: x = -b/(2a) = -8/(2·2) = -2.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Building Consecutive Symmetric Integers',
      prompt: 'If a parabola’s vertex is at <span class="math">x = 3</span>, which 5 consecutive integer <span class="math">x</span>-values are centered around it?',
      options: [
        { id: 'A', html: '<span class="math">-2, -1, 0, 1, 2</span>' },
        { id: 'B', html: '<span class="math">1, 2, 3, 4, 5</span>' },
        { id: 'C', html: '<span class="math">3, 4, 5, 6, 7</span>' },
        { id: 'D', html: '<span class="math">-5, -4, 3, 4, 5</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'That list centers on x = 0 instead of x = 3.',
        B: 'Correct! Step 1 and 2 units left (2, 1) and right (4, 5) of vertex x = 3.',
        C: 'Putting 3 first loses the symmetric left side of the parabola.',
        D: '1 and 2 mirror 4 and 5 cleanly at equal distances from 3.'
      },
      explain: 'Center on 3 and list two integers below and two integers above: 1, 2, 3, 4, 5.'
    }
  },

  q12: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Reading the Vertex from Vertex Form',
      prompt: 'What is the vertex of <span class="math">f(x) = (x - 4)<sup>2</sup> + 1</span>?',
      options: [
        { id: 'A', html: '<span class="math">(-4, 1)</span>' },
        { id: 'B', html: '<span class="math">(4, 1)</span>' },
        { id: 'C', html: '<span class="math">(4, -1)</span>' },
        { id: 'D', html: '<span class="math">(-4, -1)</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'h flips sign inside (x - h)²: x - 4 = 0 happens at x = +4, not -4.',
        B: 'Correct! In f(x) = a(x - h)² + k, vertex is (h, k) = (4, 1).',
        C: 'k keeps its exact sign (+1), only h flips sign.',
        D: 'Only h changes sign relative to the parenthesis; k stays +1.'
      },
      explain: 'Match f(x) = (x - 4)² + 1 to a(x - h)² + k: h = 4, k = 1 -> vertex (4, 1).'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Upward vs. Downward Parabola Opening',
      prompt: 'Does the graph of <span class="math">f(x) = (x - 2)<sup>2</sup> - 3</span> open <strong>upward</strong> or <strong>downward</strong>?',
      options: [
        { id: 'A', html: 'Upward (U-shape), because <span class="math">a = +1 &gt; 0</span>' },
        { id: 'B', html: 'Downward (∩-shape), because <span class="math">k = -3 &lt; 0</span>' },
        { id: 'C', html: 'Downward (∩-shape), because of <span class="math">x - 2</span>' },
        { id: 'D', html: 'Opens sideways to the right' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! The coefficient a in front of (x - 2)² is +1 > 0, so it opens upward.',
        B: 'k = -3 only shifts the vertex down to y = -3; it does not flip the opening direction.',
        C: 'x - 2 only shifts the vertex horizontally right by 2.',
        D: 'y = a(x - h)² + k functions always open vertically (up or down).'
      },
      explain: 'Opening direction depends strictly on a in front of (x - h)²: a = +1 > 0 means upward.'
    }
  },

  q13: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Testing (0, 0) in a Quadratic Inequality',
      prompt: 'Test <span class="math">(0, 0)</span> in the inequality <span class="math">y &gt; x<sup>2</sup> - 4x - 5</span>. Should you shade the region containing <span class="math">(0, 0)</span>?',
      options: [
        { id: 'A', html: 'Yes, because <span class="math">0 &gt; -5</span> is True' },
        { id: 'B', html: 'No, because <span class="math">0 &gt; -5</span> is False' },
        { id: 'C', html: 'No, because <span class="math">0 &gt; 5</span> is False' },
        { id: 'D', html: 'Yes, because <span class="math">0 &gt; 5</span> is True' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Plugging in (0, 0) gives 0 > -5 (True), so shade inside the parabola containing (0, 0).',
        B: '0 is greater than -5 on the number line, so 0 > -5 is TRUE.',
        C: '0² - 4(0) - 5 = -5, not +5.',
        D: 'Careful with the sign of -5: it gives 0 > -5 (True).'
      },
      explain: 'Substitute x = 0, y = 0: 0 > 0 - 0 - 5 -> 0 > -5, which is true, so shade the region containing (0, 0).'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Dashed vs. Solid Boundary Curve',
      prompt: 'When graphing <span class="math">y &gt; x<sup>2</sup> - 2x - 3</span>, is the parabola boundary curve <strong>dashed</strong> or <strong>solid</strong>?',
      options: [
        { id: 'A', html: 'Solid curve' },
        { id: 'B', html: 'Dashed curve' },
        { id: 'C', html: 'Half solid and half dashed' },
        { id: 'D', html: 'A straight dashed line' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Solid curves only appear with ≤ or ≥ (when points on the curve itself count as solutions).',
        B: 'Correct! Strict > (or <) excludes the boundary itself, so draw a dashed parabola.',
        C: 'The entire parabola boundary uses one consistent style (dashed for >).',
        D: 'Because of x², the boundary is a curved parabola, not a straight line.'
      },
      explain: 'Strict inequalities (< or >) always use a dashed boundary; ≤ and ≥ use a solid boundary.'
    }
  },

  q14: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Finding a Mirror Point Across Axis of Symmetry',
      prompt: 'A parabola has axis of symmetry <span class="math">x = 2</span> and passes through <span class="math">(5, 7)</span>. What symmetric mirror point MUST also lie on the parabola?',
      options: [
        { id: 'A', html: '<span class="math">(-5, 7)</span>' },
        { id: 'B', html: '<span class="math">(-1, 7)</span>' },
        { id: 'C', html: '<span class="math">(1, 7)</span>' },
        { id: 'D', html: '<span class="math">(5, -7)</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'You reflected across the y-axis (x = 0) instead of across x = 2!',
        B: 'Correct! (5, 7) is 3 units right of x = 2; step 3 units left of x = 2 -> 2 - 3 = -1 -> (-1, 7).',
        C: 'From x = 2, stepping 3 units left reaches -1, not +1.',
        D: 'Horizontal symmetry keeps the same height y = 7 and mirrors x across the axis.'
      },
      explain: 'Distance from axis x = 2 to x = 5 is 3 units right. Mirror 3 units left: x = 2 - 3 = -1, keeping y = 7 -> (-1, 7).'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Horizontal Distance on a Number Line',
      prompt: 'How many units apart are <span class="math">x = -1</span> and <span class="math">x = -3</span>?',
      options: [
        { id: 'A', html: '<span class="math">1</span> unit' },
        { id: 'B', html: '<span class="math">2</span> units' },
        { id: 'C', html: '<span class="math">4</span> units' },
        { id: 'D', html: '<span class="math">-2</span> units' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Counting steps from -3 to -1: -3 -> -2 -> -1 is 2 steps.',
        B: 'Correct! |-1 - (-3)| = |-1 + 3| = 2 units.',
        C: 'Both numbers are negative (same side of 0), so subtract rather than adding 1 + 3.',
        D: 'Distance is always non-negative (+2 units).'
      },
      explain: 'Find distance using |-1 - (-3)| = 2 units.'
    }
  },

  q15: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Determining Shading from (0, 0) Test',
      prompt: 'After substituting <span class="math">(0, 0)</span> into <span class="math">y &le; x<sup>2</sup> - 3x - 2</span>, you get <span class="math">0 &le; -2</span>. Where do you shade?',
      options: [
        { id: 'A', html: 'Shade the side containing <span class="math">(0, 0)</span>' },
        { id: 'B', html: 'Shade the side NOT containing <span class="math">(0, 0)</span>' },
        { id: 'C', html: 'Shade only on the x-axis' },
        { id: 'D', html: 'Do not shade at all' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '0 ≤ -2 is FALSE (0 is larger than -2), so (0, 0) is NOT a solution!',
        B: 'Correct! Because 0 ≤ -2 is FALSE, shade the opposite region away from (0, 0).',
        C: 'An inequality shades a full 2D region on one side of the parabola.',
        D: 'Unless there is no region, one entire side of the boundary satisfies the inequality.'
      },
      explain: '0 ≤ -2 is False, meaning (0, 0) fails the inequality—so always shade the region NOT containing (0, 0).'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Solid vs. Dashed Inequality Symbol Recognition',
      prompt: 'Does the inequality symbol <span class="math">&le;</span> use a <strong>solid</strong> or <strong>dashed</strong> boundary?',
      options: [
        { id: 'A', html: 'Dashed boundary' },
        { id: 'B', html: 'Solid boundary' },
        { id: 'C', html: 'Dotted points only' },
        { id: 'D', html: 'No boundary line/curve needed' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Dashed is used only when there is no equals bar (< or >).',
        B: 'Correct! The equals bar in ≤ ("less than or equal to") means boundary points ARE solutions, so draw it solid.',
        C: 'Continuous polynomial/quadratic inequalities use a smooth solid curve.',
        D: 'Every inequality needs its boundary drawn to separate solutions from non-solutions.'
      },
      explain: 'Remember: solid line/curve for ≤ and ≥ (equals bar included); dashed for < and >.'
    }
  }
};

  return MOD3_SCAFFOLDS;
})();

const MOD4_SCAFFOLDS = (() => {
// Algebra 1 Scaffolded Questions (Level 2 Medium Bridge & Level 1 Easy Foundation)
// Paired 1-to-1 with Module 4 Diagnostic Questions q1..q14
const MOD4_SCAFFOLDS = {
  q1: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Writing Polynomials in Standard Form',
      prompt: 'Write <span class="math">4x - 7 + 5x<sup>3</sup> - 2x<sup>2</sup></span> in <strong>Standard Form</strong> and state its degree.',
      options: [
        { id: 'A', html: '<span class="math">5x<sup>3</sup> - 2x<sup>2</sup> + 4x - 7</span> (degree 3)' },
        { id: 'B', html: '<span class="math">-7 + 4x - 2x<sup>2</sup> + 5x<sup>3</sup></span> (degree 3)' },
        { id: 'C', html: '<span class="math">5x<sup>3</sup> + 2x<sup>2</sup> + 4x - 7</span> (degree 5)' },
        { id: 'D', html: '<span class="math">4x - 2x<sup>2</sup> + 5x<sup>3</sup> - 7</span> (degree 1)' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Standard Form orders exponents from highest (3) to lowest (0), giving degree 3.',
        B: 'That is ascending order instead of descending standard form.',
        C: 'Keep -2x² negative, and degree is the highest exponent (3), not the leading coefficient (5)!',
        D: 'Re-order from highest exponent x³ down to constant, and use highest exponent 3 as the degree.'
      },
      explain: 'Sort terms from greatest exponent to constant: 5x³ - 2x² + 4x - 7. Highest exponent is 3.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Finding Degree and Leading Term',
      prompt: 'What is the <strong>degree</strong> of <span class="math">7 + 3x<sup>2</sup> - 9x<sup>4</sup></span>?',
      options: [
        { id: 'A', html: '<span class="math">7</span>' },
        { id: 'B', html: '<span class="math">2</span>' },
        { id: 'C', html: '<span class="math">4</span>' },
        { id: 'D', html: '<span class="math">-9</span>' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: '7 is the constant term (its degree is 0).',
        B: '2 is the exponent on 3x², which is smaller than 4.',
        C: 'Correct! The largest exponent on x in the polynomial is 4 (from -9x⁴).',
        D: '-9 is the leading coefficient, not the degree.'
      },
      explain: 'Degree = highest exponent on x anywhere in the polynomial. Here -9x⁴ has exponent 4.'
    }
  },

  q2: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Even Degree with Positive Leading Coefficient',
      prompt: 'How do both ends of an <strong>even-degree</strong> polynomial with a <strong>positive</strong> leading coefficient behave (for example, <span class="math">y = 2x<sup>4</sup></span>)?',
      options: [
        { id: 'A', html: 'Left down (<span class="math">-&infin;</span>), right up (<span class="math">+&infin;</span>)' },
        { id: 'B', html: 'Both ends go up (<span class="math">+&infin;</span>)' },
        { id: 'C', html: 'Both ends go down (<span class="math">-&infin;</span>)' },
        { id: 'D', html: 'Left up (<span class="math">+&infin;</span>), right down (<span class="math">-&infin;</span>)' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Opposite ends happen for odd powers (like x³), not even powers.',
        B: 'Correct! An even power makes huge ±x values positive, and a positive coefficient keeps both ends rising to +∞.',
        C: 'Both ends go down only if the leading coefficient is negative.',
        D: 'Even powers always send left and right ends in the SAME vertical direction.'
      },
      explain: 'Even degree = same direction on both ends; positive leading coefficient = both ends point up (+∞).'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Even Power of a Negative Number',
      prompt: 'What is the sign of <span class="math">(-10)<sup>4</sup></span>?',
      options: [
        { id: 'A', html: 'Positive (<span class="math">+10,000</span>)' },
        { id: 'B', html: 'Negative (<span class="math">-10,000</span>)' },
        { id: 'C', html: 'Negative (<span class="math">-40</span>)' },
        { id: 'D', html: 'Zero' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! Multiplying an even count (4) of negative numbers gives a positive product.',
        B: 'Four minus signs pair up: (-)(-) · (-)(-) = (+)(+) = +.',
        C: 'Exponents mean repeated multiplication ((-10)·(-10)·(-10)·(-10)), not multiplication by 4.',
        D: 'Multiplying nonzero numbers never gives zero.'
      },
      explain: 'Any nonzero real number raised to an even power (2, 4, 6, ...) becomes positive.'
    }
  },

  q3: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Naming Degree and Term Count Together',
      prompt: 'How do you classify the polynomial <span class="math">4x<sup>3</sup> + 7x</span>?',
      options: [
        { id: 'A', html: 'Quadratic binomial' },
        { id: 'B', html: 'Cubic binomial' },
        { id: 'C', html: 'Cubic trinomial' },
        { id: 'D', html: 'Quartic binomial' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Quadratic is degree 2, whereas 4x³ has degree 3.',
        B: 'Correct! Highest exponent 3 = cubic; 2 terms (4x³ and +7x) = binomial.',
        C: 'Count the terms: 4x³ and 7x are only 2 terms (binomial), not 3.',
        D: 'Quartic is degree 4, whereas highest exponent here is 3.'
      },
      explain: 'Degree 3 is called cubic, and 2 terms is called a binomial -> cubic binomial.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Monomial, Binomial, Trinomial Term Counts',
      prompt: 'How many terms does a <strong>binomial</strong> contain?',
      options: [
        { id: 'A', html: '<span class="math">1</span> term' },
        { id: 'B', html: '<span class="math">2</span> terms' },
        { id: 'C', html: '<span class="math">3</span> terms' },
        { id: 'D', html: '<span class="math">4</span> terms' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '1 term is a monomial (mono = one).',
        B: 'Correct! Prefix "bi-" (like bicycle) means 2 terms separated by + or -.',
        C: '3 terms is a trinomial (tri = three).',
        D: '4 or more terms is simply called a polynomial of N terms.'
      },
      explain: 'Prefixes tell term count: monomial (1), binomial (2), trinomial (3).'
    }
  },

  q4: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Matching Degree to Name (Constant, Linear, Quadratic, Cubic)',
      prompt: 'What is the degree name for a polynomial whose highest exponent is <span class="math">2</span> (such as <span class="math">5x<sup>2</sup> + x - 3</span>)?',
      options: [
        { id: 'A', html: 'Linear' },
        { id: 'B', html: 'Quadratic' },
        { id: 'C', html: 'Cubic' },
        { id: 'D', html: 'Constant' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Linear polynomials have degree 1 (highest term x¹).',
        B: 'Correct! Degree 2 polynomials are always named quadratic.',
        C: 'Cubic polynomials have degree 3.',
        D: 'Constant polynomials have degree 0 (just a number).'
      },
      explain: 'Degree names: 0 = constant, 1 = linear, 2 = quadratic, 3 = cubic, 4 = quartic.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Counting Terms in a Polynomial',
      prompt: 'Classify <span class="math">5x<sup>2</sup> - 3x + 8</span> by its <strong>number of terms</strong>.',
      options: [
        { id: 'A', html: 'Monomial (1 term)' },
        { id: 'B', html: 'Binomial (2 terms)' },
        { id: 'C', html: 'Trinomial (3 terms)' },
        { id: 'D', html: '4-term polynomial' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: 'There are + and - signs separating multiple terms.',
        B: 'Count all parts: 5x², -3x, and +8 make 3 terms.',
        C: 'Correct! 5x², -3x, and +8 are 3 separate terms -> trinomial.',
        D: 'There are only 3 terms here, not 4.'
      },
      explain: 'Count terms separated by + or -: (5x²), (-3x), (+8) = 3 terms -> trinomial.'
    }
  },

  q5: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Adding Two Trinomials',
      prompt: 'Simplify <span class="math">(3x<sup>2</sup> - 4x + 5) + (2x<sup>2</sup> + 7x - 1)</span>.',
      options: [
        { id: 'A', html: '<span class="math">5x<sup>4</sup> + 3x + 4</span>' },
        { id: 'B', html: '<span class="math">5x<sup>2</sup> + 3x + 4</span>' },
        { id: 'C', html: '<span class="math">5x<sup>2</sup> - 11x + 6</span>' },
        { id: 'D', html: '<span class="math">6x<sup>2</sup> + 3x + 4</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'When adding like terms (3x² + 2x²), keep the exponent x² unchanged—never add exponents!',
        B: 'Correct! (3+2)x² + (-4+7)x + (5-1) = 5x² + 3x + 4.',
        C: 'Check signs carefully: -4x + 7x = +3x and 5 + (-1) = +4.',
        D: 'Add 3 + 2 = 5, don’t multiply 3 × 2.'
      },
      explain: 'Group like powers and add coefficients while keeping exponents unchanged: 5x² + 3x + 4.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Combining Like Terms',
      prompt: 'Simplify by combining like terms: <span class="math">4x<sup>2</sup> - 6x + 3x<sup>2</sup> + 2x</span>.',
      options: [
        { id: 'A', html: '<span class="math">7x<sup>2</sup> - 4x</span>' },
        { id: 'B', html: '<span class="math">3x<sup>3</sup></span>' },
        { id: 'C', html: '<span class="math">7x<sup>4</sup> - 8x</span>' },
        { id: 'D', html: '<span class="math">7x<sup>2</sup> - 8x</span>' }
      ],
      ans: ['A'],
      optionFeedback: {
        A: 'Correct! 4x² + 3x² = 7x² and -6x + 2x = -4x.',
        B: 'Do not mix x² terms with x terms into x³.',
        C: 'Adding like terms never changes x² into x⁴.',
        D: '-6 + 2 = -4, not -8.'
      },
      explain: 'Add matching powers separately: (4x² + 3x²) = 7x² and (-6x + 2x) = -4x.'
    }
  },

  q6: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Subtracting Polynomials Carefully',
      prompt: 'Simplify <span class="math">(6x<sup>2</sup> + 2x - 3) - (2x<sup>2</sup> - 5x + 4)</span>.',
      options: [
        { id: 'A', html: '<span class="math">4x<sup>2</sup> - 3x + 1</span>' },
        { id: 'B', html: '<span class="math">4x<sup>2</sup> + 7x - 7</span>' },
        { id: 'C', html: '<span class="math">4x<sup>2</sup> + 7x + 1</span>' },
        { id: 'D', html: '<span class="math">4x<sup>2</sup> - 3x - 7</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'You forgot to distribute the minus sign to -5x and +4 inside the second parentheses!',
        B: 'Correct! 6x² + 2x - 3 - 2x² + 5x - 4 = 4x² + 7x - 7.',
        C: '-(+4) becomes -4, so -3 - 4 = -7, not +1.',
        D: '-(-5x) becomes +5x, so 2x + 5x = +7x.'
      },
      explain: 'Flip every sign in the subtracted group first: 6x² + 2x - 3 - 2x² + 5x - 4 = 4x² + 7x - 7.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Distributing a Minus Sign Across Parentheses',
      prompt: 'Simplify by distributing the negative sign: <span class="math">-(2x<sup>2</sup> - 5x + 4)</span>.',
      options: [
        { id: 'A', html: '<span class="math">-2x<sup>2</sup> - 5x + 4</span>' },
        { id: 'B', html: '<span class="math">-2x<sup>2</sup> + 5x - 4</span>' },
        { id: 'C', html: '<span class="math">-2x<sup>2</sup> + 5x + 4</span>' },
        { id: 'D', html: '<span class="math">2x<sup>2</sup> + 5x - 4</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'A negative outside parentheses flips ALL three signs inside, not just the first term.',
        B: 'Correct! Every term’s sign flips: +2x² -> -2x², -5x -> +5x, +4 -> -4.',
        C: 'Don’t forget to flip +4 to -4 as well.',
        D: 'The first term +2x² also flips to -2x².'
      },
      explain: 'Multiply every term inside by -1, reversing every single sign: -2x² + 5x - 4.'
    }
  },

  q7: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Multiplying Binomials (FOIL)',
      prompt: 'Multiply and simplify: <span class="math">(x + 4)(x - 2)</span>.',
      options: [
        { id: 'A', html: '<span class="math">x<sup>2</sup> - 8</span>' },
        { id: 'B', html: '<span class="math">x<sup>2</sup> + 2x - 8</span>' },
        { id: 'C', html: '<span class="math">x<sup>2</sup> - 2x - 8</span>' },
        { id: 'D', html: '<span class="math">x<sup>2</sup> + 6x - 8</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Make sure to include Outer (-2x) and Inner (+4x) middle terms!',
        B: 'Correct! x² - 2x + 4x - 8 = x² + 2x - 8.',
        C: '+4x - 2x = +2x, positive because 4 > 2.',
        D: 'Check your signs: 4 + (-2) = +2, not +6.'
      },
      explain: 'FOIL: x·x - 2x + 4x - 8 = x² + 2x - 8.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Distributing a Monomial Over a Trinomial',
      prompt: 'Expand <span class="math">x(x<sup>2</sup> - 3x + 4)</span>.',
      options: [
        { id: 'A', html: '<span class="math">x<sup>3</sup> - 3x + 4</span>' },
        { id: 'B', html: '<span class="math">x<sup>3</sup> - 3x<sup>2</sup> + 4x</span>' },
        { id: 'C', html: '<span class="math">x<sup>2</sup> - 3x<sup>2</sup> + 4x</span>' },
        { id: 'D', html: '<span class="math">x<sup>3</sup> - 3x<sup>2</sup> + 4</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Multiply x by EVERY term inside parentheses, raising each term’s x exponent by 1.',
        B: 'Correct! x·x² = x³, x·(-3x) = -3x², and x·4 = 4x.',
        C: 'x · x² = x¹⁺² = x³, not x².',
        D: 'Remember to multiply x by the constant +4 too (giving +4x).'
      },
      explain: 'Distribute x to each term and add 1 to each exponent: x³ - 3x² + 4x.'
    }
  },

  q8: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Multiplying Two-Term Higher-Degree Polynomials',
      prompt: 'Multiply and simplify: <span class="math">(x<sup>2</sup> + 2x)(x - 3)</span>.',
      options: [
        { id: 'A', html: '<span class="math">x<sup>3</sup> - 6x</span>' },
        { id: 'B', html: '<span class="math">x<sup>3</sup> - x<sup>2</sup> - 6x</span>' },
        { id: 'C', html: '<span class="math">x<sup>3</sup> + x<sup>2</sup> - 6x</span>' },
        { id: 'D', html: '<span class="math">x<sup>3</sup> - 5x<sup>2</sup> - 6x</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'You forgot the middle x² terms (-3x² + 2x²) when multiplying!',
        B: 'Correct! x³ - 3x² + 2x² - 6x = x³ - x² - 6x.',
        C: '-3x² + 2x² = -1x², not +1x².',
        D: 'Notice 2x · x is +2x², so combine -3x² + 2x² = -x².'
      },
      explain: 'Distribute: x²(x - 3) + 2x(x - 3) = x³ - 3x² + 2x² - 6x = x³ - x² - 6x.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Product Rule for Exponents',
      prompt: 'Simplify <span class="math">(x<sup>2</sup>)(x<sup>2</sup>)</span> using exponent laws.',
      options: [
        { id: 'A', html: '<span class="math">2x<sup>2</sup></span>' },
        { id: 'B', html: '<span class="math">x<sup>4</sup></span>' },
        { id: 'C', html: '<span class="math">2x<sup>4</sup></span>' },
        { id: 'D', html: '<span class="math">x<sup>2</sup></span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '2x² is x² + x² (addition), whereas multiplication adds the exponents!',
        B: 'Correct! When multiplying matching bases, add exponents: x²⁺² = x⁴.',
        C: 'The coefficients are 1 × 1 = 1, not 2.',
        D: 'Multiplying x² by x² changes the exponent (2 + 2 = 4).'
      },
      explain: 'Product rule: xᵃ · xᵇ = xᵃ⁺ᵇ, so x² · x² = x²⁺² = x⁴.'
    }
  },

  q9: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Multiplying a Monomial by a Binomial',
      prompt: 'Simplify <span class="math">5x<sup>2</sup>(4x - 3)</span>.',
      options: [
        { id: 'A', html: '<span class="math">20x<sup>2</sup> - 15</span>' },
        { id: 'B', html: '<span class="math">20x<sup>3</sup> - 15x<sup>2</sup></span>' },
        { id: 'C', html: '<span class="math">9x<sup>3</sup> - 8x<sup>2</sup></span>' },
        { id: 'D', html: '<span class="math">20x<sup>3</sup> - 3</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Multiply x² by BOTH 4x (giving x³) and -3 (keeping x²).',
        B: 'Correct! 5x² · 4x = 20x³ and 5x² · (-3) = -15x².',
        C: 'Multiply coefficients (5 × 4 = 20, 5 × -3 = -15), don’t add them.',
        D: 'Remember to distribute 5x² to -3 as well!'
      },
      explain: 'Multiply coefficients and add x exponents: 5x²·4x = 20x³ and 5x²·(-3) = -15x².'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Multiplying Two Monomials',
      prompt: 'Simplify <span class="math">(3x<sup>2</sup>)(5x)</span>.',
      options: [
        { id: 'A', html: '<span class="math">8x<sup>3</sup></span>' },
        { id: 'B', html: '<span class="math">15x<sup>2</sup></span>' },
        { id: 'C', html: '<span class="math">15x<sup>3</sup></span>' },
        { id: 'D', html: '<span class="math">15x</span>' }
      ],
      ans: ['C'],
      optionFeedback: {
        A: 'Multiply coefficients (3 × 5 = 15), only add the exponents.',
        B: 'Remember x has an invisible exponent of 1: x² · x¹ = x³.',
        C: 'Correct! (3 · 5)(x² · x¹) = 15x³.',
        D: 'Do not lose the x² factor when multiplying!'
      },
      explain: 'Multiply numbers (3 × 5 = 15) and add exponents (2 + 1 = 3): 15x³.'
    }
  },

  q10: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Dividing Quadratics by Factoring & Canceling',
      prompt: 'Divide <span class="math"><span class="frac"><span>x<sup>2</sup> + 5x + 6</span><span>x + 2</span></span></span> (for <span class="math">x &ne; -2</span>).',
      options: [
        { id: 'A', html: '<span class="math">x + 4</span>' },
        { id: 'B', html: '<span class="math">x + 3</span>' },
        { id: 'C', html: '<span class="math">x - 3</span>' },
        { id: 'D', html: '<span class="math">x<sup>2</sup> + 3</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Check (x + 2)(x + 4) = x² + 6x + 8 (not x² + 5x + 6).',
        B: 'Correct! Factor the numerator into (x + 2)(x + 3), then cancel (x + 2) to get x + 3.',
        C: '(x + 2)(x - 3) ends in -6, not +6.',
        D: 'x² ÷ x reduces the degree to x¹, not x².'
      },
      explain: 'x² + 5x + 6 factors as (x + 2)(x + 3). Dividing by (x + 2) leaves x + 3.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Dividing a Polynomial by a Monomial',
      prompt: 'Divide term by term: <span class="math"><span class="frac"><span>6x<sup>3</sup> - 9x<sup>2</sup></span><span>3x</span></span></span>.',
      options: [
        { id: 'A', html: '<span class="math">2x<sup>2</sup> - 9x<sup>2</sup></span>' },
        { id: 'B', html: '<span class="math">2x<sup>2</sup> - 3x</span>' },
        { id: 'C', html: '<span class="math">2x<sup>3</sup> - 3x<sup>2</sup></span>' },
        { id: 'D', html: '<span class="math">3x<sup>2</sup> - 6x</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'You must divide BOTH numerator terms by 3x, including -9x²!',
        B: 'Correct! (6x³)/(3x) = 2x² and (-9x²)/(3x) = -3x.',
        C: 'Subtract exponent 1 from each term when dividing by x: x³/x = x² and x²/x = x.',
        D: 'Divide coefficients by 3 (6 ÷ 3 = 2, 9 ÷ 3 = 3), don’t subtract 3.'
      },
      explain: 'Split into two fractions: (6x³)/(3x) - (9x²)/(3x) = 2x² - 3x.'
    }
  },

  q11: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Missing Term Placeholders in Polynomial Division',
      prompt: 'Before dividing <span class="math">3x<sup>3</sup> + 4x - 2</span> by <span class="math">x - 1</span>, how must you list the dividend coefficients?',
      options: [
        { id: 'A', html: '<span class="math">3, 4, -2</span>' },
        { id: 'B', html: '<span class="math">3, 0, 4, -2</span>' },
        { id: 'C', html: '<span class="math">3, 1, 4, -2</span>' },
        { id: 'D', html: '<span class="math">3, 4, 0, -2</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Notice there is NO x² term! You must put a 0 placeholder so powers line up.',
        B: 'Correct! 3x³ + 0x² + 4x - 2 uses coefficients 3, 0, 4, -2.',
        C: 'A missing term has coefficient 0, not 1 (1x² would change the polynomial).',
        D: 'The missing term is x² (second slot), not the x term.'
      },
      explain: 'Insert 0 for any skipped power in descending order: x³ -> x² (0) -> x¹ -> constant -> 3, 0, 4, -2.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Divisor Root in (x - k)',
      prompt: 'If you divide a polynomial by <span class="math">(x - 2)</span>, what root <span class="math">k</span> makes the divisor zero (for synthetic division)?',
      options: [
        { id: 'A', html: '<span class="math">-2</span>' },
        { id: 'B', html: '<span class="math">2</span>' },
        { id: 'C', html: '<span class="math">0</span>' },
        { id: 'D', html: '<span class="math"><span class="frac"><span>1</span><span>2</span></span></span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Set x - 2 = 0: solving gives +2, not -2.',
        B: 'Correct! Solving x - 2 = 0 gives k = +2.',
        C: '0 - 2 = -2 ≠ 0.',
        D: 'Only divide if x has a leading coefficient other than 1.'
      },
      explain: 'Always set the divisor equal to 0: x - 2 = 0 -> x = +2.'
    }
  },

  q12: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'First Quotient Term in Polynomial Long Division',
      prompt: 'When starting long division of <span class="math">x<sup>3</sup> + 5x<sup>2</sup> - 4</span> by <span class="math">x<sup>2</sup> + 2x - 1</span>, what is the <strong>first term</strong> of the quotient?',
      options: [
        { id: 'A', html: '<span class="math">1</span>' },
        { id: 'B', html: '<span class="math">x</span>' },
        { id: 'C', html: '<span class="math">x<sup>2</sup></span>' },
        { id: 'D', html: '<span class="math">5</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'x³ ÷ x² = x¹ = x, not 1.',
        B: 'Correct! Divide the leading term of the dividend (x³) by the leading term of the divisor (x²): x³ / x² = x.',
        C: 'x² · x² would give x⁴, which is too high.',
        D: 'Focus only on the highest-degree leading terms first: x³ ÷ x² = x.'
      },
      explain: 'Divide leading terms: x³ ÷ x² = x, so x is the first term placed in the quotient.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Subtracting Vertically in Long Division',
      prompt: 'In a long-division step, subtract <span class="math">(x<sup>3</sup> + x<sup>2</sup> - x)</span> from <span class="math">(x<sup>3</sup> + 3x<sup>2</sup> + 2x)</span>.',
      options: [
        { id: 'A', html: '<span class="math">2x<sup>2</sup> + x</span>' },
        { id: 'B', html: '<span class="math">2x<sup>2</sup> + 3x</span>' },
        { id: 'C', html: '<span class="math">4x<sup>2</sup> + x</span>' },
        { id: 'D', html: '<span class="math">2x<sup>2</sup> - 3x</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Careful on +2x - (-x): subtracting negative x ADDS x -> 2x + x = +3x!',
        B: 'Correct! (x³ - x³) = 0, (3x² - x²) = 2x², and (2x - (-x)) = 3x.',
        C: 'Subtract 3x² - 1x² = 2x², don’t add them.',
        D: 'Check the sign on x: +2x - (-1x) = +3x.'
      },
      explain: 'Subtract term by term: (x³ - x³) + (3x² - x²) + (2x - (-x)) = 2x² + 3x.'
    }
  },

  q13: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Zeros from Factored Polynomial Form',
      prompt: 'What are the real solutions (x-intercepts) of <span class="math">(x + 4)(x - 1)(x - 5) = 0</span>?',
      options: [
        { id: 'A', html: '<span class="math">4, -1, -5</span>' },
        { id: 'B', html: '<span class="math">-4, 1, 5</span>' },
        { id: 'C', html: '<span class="math">-4, -1, -5</span>' },
        { id: 'D', html: '<span class="math">4, 1, 5</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'Every factor flips sign when solved for 0: x + 4 = 0 gives -4, and x - 1 = 0 gives +1.',
        B: 'Correct! Set each factor to 0 -> x = -4, x = 1, x = 5.',
        C: 'x - 1 = 0 solves to +1 and x - 5 = 0 solves to +5.',
        D: 'x + 4 = 0 solves to -4 (subtract 4 from both sides).'
      },
      explain: 'By the Zero Product Property, set each factor = 0: x = -4, x = 1, and x = 5.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'One-Step Zero Factor Solution',
      prompt: 'Solve for <span class="math">x</span>: <span class="math">x + 6 = 0</span>.',
      options: [
        { id: 'A', html: '<span class="math">x = 6</span>' },
        { id: 'B', html: '<span class="math">x = -6</span>' },
        { id: 'C', html: '<span class="math">x = 0</span>' },
        { id: 'D', html: '<span class="math">x = <span class="frac"><span>1</span><span>6</span></span></span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '6 + 6 = 12 ≠ 0.',
        B: 'Correct! Subtract 6 from both sides: x = -6.',
        C: '0 + 6 = 6 ≠ 0.',
        D: 'Undo addition by subtracting 6, not dividing.'
      },
      explain: 'Subtract 6 from both sides to isolate x: x = -6.'
    }
  },

  q14: {
    medium: {
      level: 2,
      label: 'Bridge',
      skill: 'Turning Points Rule (n - 1)',
      prompt: 'A polynomial has <strong>degree 4</strong>. What is the <strong>maximum number of turning points</strong> (peaks and valleys) its graph can have?',
      options: [
        { id: 'A', html: '<span class="math">4</span>' },
        { id: 'B', html: '<span class="math">3</span>' },
        { id: 'C', html: '<span class="math">5</span>' },
        { id: 'D', html: '<span class="math">2</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: '4 is the maximum number of real zeros (x-intercepts), whereas turning points max out at n - 1.',
        B: 'Correct! A degree-n polynomial has at most n - 1 turning points: 4 - 1 = 3.',
        C: 'Turning points are always strictly fewer than the degree.',
        D: 'A W-shaped quartic (degree 4) can bend 3 times (two valleys and one peak).'
      },
      explain: 'Rule: a polynomial of degree n has at most n - 1 turning points. For degree 4, 4 - 1 = 3.'
    },
    easy: {
      level: 1,
      label: 'Foundation',
      skill: 'Turning Point of a Parabola (Degree 2)',
      prompt: 'How many turning points (changes between decreasing and increasing) does a quadratic parabola <span class="math">y = x<sup>2</sup></span> (degree 2) have?',
      options: [
        { id: 'A', html: '<span class="math">0</span>' },
        { id: 'B', html: '<span class="math">1</span>' },
        { id: 'C', html: '<span class="math">2</span>' },
        { id: 'D', html: '<span class="math">3</span>' }
      ],
      ans: ['B'],
      optionFeedback: {
        A: 'A straight line (degree 1) has 0 turning points; a parabola bends once at its vertex.',
        B: 'Correct! A U-shaped parabola switches direction once at its vertex -> 1 turning point (2 - 1 = 1).',
        C: '2 is the degree of x², not its turning point count.',
        D: 'A parabola only has one vertex where direction reverses.'
      },
      explain: 'A parabola goes down on the left, turns once at its vertex (1 turning point), then goes up on the right.'
    }
  }
};

  return MOD4_SCAFFOLDS;
})();









function attachScaffolds(mod, scaffoldMap) {
  for (const q of mod.diagnostic || []) {
    const sc = scaffoldMap[`q${q.num}`];
    if (sc) q.scaffolds = sc;
  }
}

attachScaffolds(MOD1, MOD1_SCAFFOLDS);
attachScaffolds(MOD2, MOD2_SCAFFOLDS);
attachScaffolds(MOD3, MOD3_SCAFFOLDS);
attachScaffolds(MOD4, MOD4_SCAFFOLDS);
const MODULES = {
  mod1: MOD1,
  mod2: MOD2,
  mod3: MOD3,
  mod4: MOD4
};
const MODULE_LIST = [MOD1, MOD2, MOD3, MOD4];

export { MOD1, MOD2, MOD3, MOD4, MODULES, MODULE_LIST };
