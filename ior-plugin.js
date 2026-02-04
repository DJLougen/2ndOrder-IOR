/**
 * Inhibition of Return Plugin for jsPsych 7
 *
 * Second-order motion IOR task using texture-defined cues/targets.
 * Cue and target are circular regions where the flickering static "freezes".
 *
 * Trial sequence:
 * 1. Fixation + flickering noise
 * 2. Cue appears (static freezes in one circle)
 * 3. Cue disappears (back to all flickering)
 * 4. Target appears (static freezes in one circle)
 * 5. Participant responds left/right
 */

var jsPsychIOR = (function (jspsych) {
    "use strict";

    const info = {
        name: "ior",
        parameters: {
            /** Size of each noise pixel */
            pixel_size: {
                type: jspsych.ParameterType.INT,
                default: 2
            },
            /** Target luminance (0-1) */
            luminance: {
                type: jspsych.ParameterType.FLOAT,
                default: 0.5
            },
            /** Radius of cue/target circles in pixels */
            circle_radius: {
                type: jspsych.ParameterType.INT,
                default: 80
            },
            /** Distance from center to circle centers (eccentricity) */
            eccentricity: {
                type: jspsych.ParameterType.INT,
                default: 200
            },
            /** Cue location: 'left' or 'right' */
            cue_location: {
                type: jspsych.ParameterType.STRING,
                default: 'left'
            },
            /** Target location: 'left' or 'right' */
            target_location: {
                type: jspsych.ParameterType.STRING,
                default: 'left'
            },
            /** Duration before cue (ms) */
            pre_cue_duration: {
                type: jspsych.ParameterType.INT,
                default: 500
            },
            /** Cue duration (ms) */
            cue_duration: {
                type: jspsych.ParameterType.INT,
                default: 100
            },
            /** Stimulus onset asynchrony - time from cue onset to target onset (ms) */
            soa: {
                type: jspsych.ParameterType.INT,
                default: 300
            },
            /** Maximum time to wait for response (ms) */
            response_timeout: {
                type: jspsych.ParameterType.INT,
                default: 2000
            },
            /** Left response key */
            left_key: {
                type: jspsych.ParameterType.KEY,
                default: 'ArrowLeft'
            },
            /** Right response key */
            right_key: {
                type: jspsych.ParameterType.KEY,
                default: 'ArrowRight'
            },
            /** Fixation cross size */
            fixation_size: {
                type: jspsych.ParameterType.INT,
                default: 40
            },
            /** Fixation cross thickness */
            fixation_thickness: {
                type: jspsych.ParameterType.INT,
                default: 4
            }
        }
    };

    class IORPlugin {
        constructor(jsPsych) {
            this.jsPsych = jsPsych;
        }

        trial(display_element, trial) {
            // Clear display
            while (display_element.firstChild) {
                display_element.removeChild(display_element.firstChild);
            }

            // Create canvas
            const canvas = document.createElement('canvas');
            canvas.id = 'ior-canvas';
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            display_element.appendChild(canvas);

            const ctx = canvas.getContext('2d');

            // Calculate dimensions
            const noiseWidth = Math.ceil(canvas.width / trial.pixel_size);
            const noiseHeight = Math.ceil(canvas.height / trial.pixel_size);

            // Pre-calculate colors
            const dark = Math.round(trial.luminance * 255 * 0.2);
            const light = Math.round(trial.luminance * 255 * 1.8);
            const black = Math.max(0, dark);
            const white = Math.min(255, light);

            // Circle centers
            const centerX = canvas.width / 2;
            const centerY = canvas.height / 2;
            const leftCircle = { x: centerX - trial.eccentricity, y: centerY };
            const rightCircle = { x: centerX + trial.eccentricity, y: centerY };

            // ImageData for fast rendering
            const imageData = ctx.createImageData(canvas.width, canvas.height);
            const data = imageData.data;

            // Store frozen noise patterns for cue/target regions
            let frozenNoiseLeft = null;
            let frozenNoiseRight = null;

            // Trial state
            let phase = 'pre_cue'; // pre_cue, cue, post_cue, target, responded
            let animationId;
            let trialStartTime = performance.now();
            let targetOnsetTime = null;
            let responseAllowed = false;

            // Generate frozen noise for a circular region
            const generateFrozenNoise = (circleX, circleY, radius) => {
                const frozen = [];
                for (let y = 0; y < noiseHeight; y++) {
                    const row = [];
                    for (let x = 0; x < noiseWidth; x++) {
                        const screenX = x * trial.pixel_size + trial.pixel_size / 2;
                        const screenY = y * trial.pixel_size + trial.pixel_size / 2;
                        const dist = Math.sqrt((screenX - circleX) ** 2 + (screenY - circleY) ** 2);

                        if (dist <= radius) {
                            row.push(Math.random() > 0.5 ? white : black);
                        } else {
                            row.push(null); // Not in circle
                        }
                    }
                    frozen.push(row);
                }
                return frozen;
            };

            // Pre-generate frozen patterns for both locations
            frozenNoiseLeft = generateFrozenNoise(leftCircle.x, leftCircle.y, trial.circle_radius);
            frozenNoiseRight = generateFrozenNoise(rightCircle.x, rightCircle.y, trial.circle_radius);

            // Check if a noise pixel is inside a circle
            const isInCircle = (noiseX, noiseY, circleX, circleY, radius) => {
                const screenX = noiseX * trial.pixel_size + trial.pixel_size / 2;
                const screenY = noiseY * trial.pixel_size + trial.pixel_size / 2;
                const dist = Math.sqrt((screenX - circleX) ** 2 + (screenY - circleY) ** 2);
                return dist <= radius;
            };

            // Draw fixation cross
            const drawFixation = () => {
                const halfSize = trial.fixation_size / 2;
                ctx.strokeStyle = 'black';
                ctx.lineWidth = trial.fixation_thickness;
                ctx.lineCap = 'round';

                ctx.beginPath();
                ctx.moveTo(centerX - halfSize, centerY);
                ctx.lineTo(centerX + halfSize, centerY);
                ctx.stroke();

                ctx.beginPath();
                ctx.moveTo(centerX, centerY - halfSize);
                ctx.lineTo(centerX, centerY + halfSize);
                ctx.stroke();
            };

            // Animation loop
            const animate = () => {
                const now = performance.now();
                const elapsed = now - trialStartTime;

                // Update phase based on timing
                if (phase === 'pre_cue' && elapsed >= trial.pre_cue_duration) {
                    phase = 'cue';
                }
                if (phase === 'cue' && elapsed >= trial.pre_cue_duration + trial.cue_duration) {
                    phase = 'post_cue';
                }
                if (phase === 'post_cue' && elapsed >= trial.pre_cue_duration + trial.soa) {
                    phase = 'target';
                    targetOnsetTime = now;
                    responseAllowed = true;
                }

                // Determine which circles should be frozen
                const freezeLeft = (phase === 'cue' && trial.cue_location === 'left') ||
                                   (phase === 'target' && trial.target_location === 'left');
                const freezeRight = (phase === 'cue' && trial.cue_location === 'right') ||
                                    (phase === 'target' && trial.target_location === 'right');

                // Generate noise
                for (let y = 0; y < noiseHeight; y++) {
                    for (let x = 0; x < noiseWidth; x++) {
                        let val;

                        // Check if in frozen region
                        const inLeft = isInCircle(x, y, leftCircle.x, leftCircle.y, trial.circle_radius);
                        const inRight = isInCircle(x, y, rightCircle.x, rightCircle.y, trial.circle_radius);

                        if (freezeLeft && inLeft && frozenNoiseLeft[y][x] !== null) {
                            val = frozenNoiseLeft[y][x];
                        } else if (freezeRight && inRight && frozenNoiseRight[y][x] !== null) {
                            val = frozenNoiseRight[y][x];
                        } else {
                            val = Math.random() > 0.5 ? white : black;
                        }

                        // Fill pixel block
                        for (let py = 0; py < trial.pixel_size; py++) {
                            for (let px = 0; px < trial.pixel_size; px++) {
                                const screenX = x * trial.pixel_size + px;
                                const screenY = y * trial.pixel_size + py;

                                if (screenX < canvas.width && screenY < canvas.height) {
                                    const idx = (screenY * canvas.width + screenX) * 4;
                                    data[idx] = val;
                                    data[idx + 1] = val;
                                    data[idx + 2] = val;
                                    data[idx + 3] = 255;
                                }
                            }
                        }
                    }
                }

                ctx.putImageData(imageData, 0, 0);
                drawFixation();

                // Check for timeout
                if (phase === 'target' && responseAllowed &&
                    (now - targetOnsetTime) >= trial.response_timeout) {
                    endTrial(null, null);
                    return;
                }

                if (phase !== 'responded') {
                    animationId = requestAnimationFrame(animate);
                }
            };

            // End trial
            const endTrial = (key, rt) => {
                phase = 'responded';
                cancelAnimationFrame(animationId);
                document.removeEventListener('keydown', handleKeypress);

                // Draw final frame: gray background + fixation (no clearing, smooth transition)
                ctx.fillStyle = '#808080';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                drawFixation();

                const correct = key === null ? null :
                    (key === trial.left_key && trial.target_location === 'left') ||
                    (key === trial.right_key && trial.target_location === 'right');

                this.jsPsych.finishTrial({
                    rt: rt,
                    key_pressed: key,
                    cue_location: trial.cue_location,
                    target_location: trial.target_location,
                    cued: trial.cue_location === trial.target_location,
                    correct: correct,
                    soa: trial.soa
                });
            };

            // Keyboard handler
            const handleKeypress = (e) => {
                if (!responseAllowed) return;

                if (e.key === trial.left_key || e.key === trial.right_key) {
                    const rt = performance.now() - targetOnsetTime;
                    endTrial(e.key, rt);
                }
            };

            document.addEventListener('keydown', handleKeypress);

            // Start animation
            animate();
        }
    }

    IORPlugin.info = info;

    return IORPlugin;
})(jsPsychModule);
