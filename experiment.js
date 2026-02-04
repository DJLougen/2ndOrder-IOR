/**
 * Second Order Motion - Inhibition of Return Experiment
 *
 * Cue and target are defined by static "freezing" in circular regions.
 * This creates texture-defined (second-order) stimuli with no luminance cues.
 */

const jsPsych = initJsPsych({
    on_finish: function() {
        const trials = jsPsych.data.get().filter({trial_type: 'ior'});
        const cued = trials.filter({cued: true});
        const uncued = trials.filter({cued: false});

        console.log('=== IOR Results ===');
        console.log('Cued RT:', cued.select('rt').mean().toFixed(0), 'ms');
        console.log('Uncued RT:', uncued.select('rt').mean().toFixed(0), 'ms');
        console.log('IOR Effect:', (cued.select('rt').mean() - uncued.select('rt').mean()).toFixed(0), 'ms');
    }
});

// ============================================
// CONFIGURATION - All variables defined first
// ============================================

// Eccentricity - distance from center to cue/target circles
const eccentricityPx = 350;

// CSS helper
const fullScreenCenter = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    display: flex;
    justify-content: center;
    align-items: center;
    background: #808080;
`;

// Trial variables
const trial_variables = [];
const soas = [50, 250, 500, 750];
const repetitions = 2;

for (let rep = 0; rep < repetitions; rep++) {
    for (const soa of soas) {
        for (const cue of ['left', 'right']) {
            for (const target of ['left', 'right']) {
                trial_variables.push({ cue_location: cue, target_location: target, soa: soa });
            }
        }
    }
}

// ============================================
// EXPERIMENT TIMELINE
// ============================================

const enterFullscreen = {
    type: jsPsychFullscreen,
    fullscreen_mode: true,
    message: `
        <div style="max-width: 600px; margin: auto; text-align: center; padding: 40px;">
            <h2>Inhibition of Return Task</h2>
            <p>This experiment requires fullscreen mode.</p>
        </div>
    `,
    button_label: 'Enter Fullscreen',
    on_finish: function() {
        document.body.style.cursor = 'none';
    }
};

const instructions = {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `
        <div style="${fullScreenCenter}">
            <div style="max-width: 700px; text-align: left; line-height: 1.6; color: black; background: white; padding: 40px; border-radius: 10px;">
                <h2 style="text-align: center; margin-top: 0;">Instructions</h2>
                <p>Keep your eyes on the <strong>central fixation cross</strong>.</p>
                <p>One circle will briefly "freeze" (cue) - ignore it.</p>
                <p>Then another will freeze (target) - respond:</p>
                <ul>
                    <li><strong>Left Arrow</strong> → Target on LEFT</li>
                    <li><strong>Right Arrow</strong> → Target on RIGHT</li>
                </ul>
                <p style="text-align: center; margin-top: 20px;">Press any key to begin.</p>
            </div>
        </div>
    `,
    post_trial_gap: 0
};

const ior_trial = {
    type: jsPsychIOR,
    pixel_size: 2,
    luminance: 0.5,
    circle_radius: 80,
    eccentricity: eccentricityPx,
    cue_location: jsPsych.timelineVariable('cue_location'),
    target_location: jsPsych.timelineVariable('target_location'),
    pre_cue_duration: function() { return 800 + Math.random() * 400; },
    cue_duration: 100,
    soa: jsPsych.timelineVariable('soa'),
    response_timeout: 2000,
    left_key: 'ArrowLeft',
    right_key: 'ArrowRight',
    fixation_size: 40,
    fixation_thickness: 4
};

// Gray screen ITI between trials (500ms)
const iti = {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `<div style="${fullScreenCenter}"></div>`,
    choices: "NO_KEYS",
    trial_duration: 500
};

const trial_procedure = {
    timeline: [ior_trial, iti],
    timeline_variables: trial_variables,
    randomize_order: true
};

const endScreen = {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: function() {
        const trials = jsPsych.data.get().filter({trial_type: 'ior'});
        const cued = trials.filter({cued: true});
        const uncued = trials.filter({cued: false});
        const cuedRT = cued.select('rt').mean();
        const uncuedRT = uncued.select('rt').mean();
        const iorEffect = cuedRT - uncuedRT;

        return `
            <div style="${fullScreenCenter}">
                <div style="max-width: 600px; text-align: center; color: black; background: white; padding: 40px; border-radius: 10px;">
                    <h2 style="margin-top: 0;">Complete!</h2>
                    <p>Cued RT: ${cuedRT.toFixed(0)} ms</p>
                    <p>Uncued RT: ${uncuedRT.toFixed(0)} ms</p>
                    <p><strong>IOR Effect: ${iorEffect.toFixed(0)} ms</strong></p>
                    <p style="margin-top: 20px;">Press any key to finish.</p>
                </div>
            </div>
        `;
    }
};

jsPsych.run([enterFullscreen, instructions, trial_procedure, endScreen]);
