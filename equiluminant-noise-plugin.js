/**
 * Equiluminant Noise Plugin for jsPsych 7
 *
 * Creates a full-screen flickering TV static noise pattern (black & white).
 * Each frame regenerates random noise for classic "snow" effect.
 * Mean luminance is equiluminant (50% black, 50% white pixels).
 * Trial ends when spacebar is pressed.
 */

var jsPsychEquiluminantNoise = (function (jspsych) {
    "use strict";

    const info = {
        name: "equiluminant-noise",
        parameters: {
            /** Size of each noise pixel (in screen pixels) */
            pixel_size: {
                type: jspsych.ParameterType.INT,
                default: 2
            },
            /** Target luminance (0-1, where 0.5 is mid-gray) */
            luminance: {
                type: jspsych.ParameterType.FLOAT,
                default: 0.5
            },
            /** Key to end trial */
            end_key: {
                type: jspsych.ParameterType.KEY,
                default: ' '
            },
            /** Show fixation cross */
            show_fixation: {
                type: jspsych.ParameterType.BOOL,
                default: true
            },
            /** Fixation cross size in pixels */
            fixation_size: {
                type: jspsych.ParameterType.INT,
                default: 40
            },
            /** Fixation cross thickness in pixels */
            fixation_thickness: {
                type: jspsych.ParameterType.INT,
                default: 4
            }
        }
    };

    class EquiluminantNoisePlugin {
        constructor(jsPsych) {
            this.jsPsych = jsPsych;
        }

        trial(display_element, trial) {
            // Clear display using safe DOM method
            while (display_element.firstChild) {
                display_element.removeChild(display_element.firstChild);
            }

            // Create canvas
            const canvas = document.createElement('canvas');
            canvas.id = 'noise-canvas';
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            display_element.appendChild(canvas);

            const ctx = canvas.getContext('2d');

            // Calculate noise dimensions
            const noiseWidth = Math.ceil(canvas.width / trial.pixel_size);
            const noiseHeight = Math.ceil(canvas.height / trial.pixel_size);

            // Pre-calculate black and white values
            const dark = Math.round(trial.luminance * 255 * 0.2);
            const light = Math.round(trial.luminance * 255 * 1.8);
            const black = Math.max(0, dark);
            const white = Math.min(255, light);

            // Use ImageData for fast pixel manipulation
            const imageData = ctx.createImageData(canvas.width, canvas.height);
            const data = imageData.data;

            let animationId;

            // Animation loop - regenerate noise each frame for flickering effect
            const animate = () => {
                // Generate fresh random noise each frame
                for (let y = 0; y < noiseHeight; y++) {
                    for (let x = 0; x < noiseWidth; x++) {
                        const val = Math.random() > 0.5 ? white : black;

                        // Fill the pixel block
                        for (let py = 0; py < trial.pixel_size; py++) {
                            for (let px = 0; px < trial.pixel_size; px++) {
                                const screenX = x * trial.pixel_size + px;
                                const screenY = y * trial.pixel_size + py;

                                if (screenX < canvas.width && screenY < canvas.height) {
                                    const idx = (screenY * canvas.width + screenX) * 4;
                                    data[idx] = val;     // R
                                    data[idx + 1] = val; // G
                                    data[idx + 2] = val; // B
                                    data[idx + 3] = 255; // A
                                }
                            }
                        }
                    }
                }

                ctx.putImageData(imageData, 0, 0);

                // Draw fixation cross on top of noise
                if (trial.show_fixation) {
                    const centerX = canvas.width / 2;
                    const centerY = canvas.height / 2;
                    const halfSize = trial.fixation_size / 2;

                    ctx.strokeStyle = 'black';
                    ctx.lineWidth = trial.fixation_thickness;
                    ctx.lineCap = 'round';

                    // Horizontal line
                    ctx.beginPath();
                    ctx.moveTo(centerX - halfSize, centerY);
                    ctx.lineTo(centerX + halfSize, centerY);
                    ctx.stroke();

                    // Vertical line
                    ctx.beginPath();
                    ctx.moveTo(centerX, centerY - halfSize);
                    ctx.lineTo(centerX, centerY + halfSize);
                    ctx.stroke();
                }

                animationId = requestAnimationFrame(animate);
            };

            // Start animation
            animate();

            // Record start time
            const startTime = performance.now();

            // Keyboard listener
            const handleKeypress = (e) => {
                if (e.key === trial.end_key || e.code === 'Space') {
                    // Clean up
                    cancelAnimationFrame(animationId);
                    document.removeEventListener('keydown', handleKeypress);

                    // Clear display using safe DOM method
                    while (display_element.firstChild) {
                        display_element.removeChild(display_element.firstChild);
                    }

                    this.jsPsych.finishTrial({
                        rt: performance.now() - startTime,
                        key_pressed: e.key
                    });
                }
            };

            document.addEventListener('keydown', handleKeypress);
        }

    }

    EquiluminantNoisePlugin.info = info;

    return EquiluminantNoisePlugin;
})(jsPsychModule);
