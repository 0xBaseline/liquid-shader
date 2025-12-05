uniform float uTime;
uniform float uFlowSpeed;
uniform float uIridescence;

varying vec3 vNormal;
varying vec3 vPosition;
varying vec3 vViewPosition;
varying float vFlowPosition;
varying float vDisplacement;

#define PI 3.14159265359

// Iridescent color ramp for EDGES ONLY: Violet -> Indigo -> Teal -> Cyan
vec3 iridescentRamp(float t) {
    vec3 deepViolet = vec3(0.3, 0.0, 0.5);
    vec3 electricIndigo = vec3(0.4, 0.1, 0.7);
    vec3 seafoamTeal = vec3(0.0, 0.8, 0.6);
    vec3 paleCyan = vec3(0.6, 1.0, 0.9);

    if (t < 0.33) {
        return mix(deepViolet, electricIndigo, t / 0.33);
    } else if (t < 0.66) {
        return mix(electricIndigo, seafoamTeal, (t - 0.33) / 0.33);
    } else {
        return mix(seafoamTeal, paleCyan, (t - 0.66) / 0.34);
    }
}

void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);

    float NdotV = max(dot(normal, viewDir), 0.0);

    // === BASE: Dark liquid mercury ===
    // Slight view-dependent darkening for depth
    float baseBrightness = 0.02 + NdotV * 0.03;
    vec3 baseColor = vec3(baseBrightness);

    // === SPECULAR: Sharp chrome reflections ===
    vec3 specular = vec3(0.0);

    vec3 lights[3];
    lights[0] = normalize(vec3(2.0, 3.0, 5.0));
    lights[1] = normalize(vec3(-3.0, 2.0, 3.0));
    lights[2] = normalize(vec3(1.0, -2.0, 4.0));

    for (int i = 0; i < 3; i++) {
        vec3 halfDir = normalize(lights[i] + viewDir);
        float NdotH = max(dot(normal, halfDir), 0.0);

        // Very sharp specular
        float spec = pow(NdotH, 400.0);

        // Softer secondary highlight
        float specSoft = pow(NdotH, 80.0) * 0.08;

        float intensity = (i == 0) ? 1.2 : 0.5;

        // Pale cyan tinted highlights
        vec3 specColor = vec3(0.8, 1.0, 0.95);
        specular += (spec + specSoft) * specColor * intensity;
    }

    // === IRIDESCENCE: Only at extreme edges ===
    // Very high power fresnel - only activates at silhouette
    float fresnel = pow(1.0 - NdotV, 8.0);

    // Even stricter edge mask
    float edgeMask = smoothstep(0.3, 0.95, fresnel);

    // Color varies along the edge based on position and thin-film
    float filmPhase = vFlowPosition * 0.5 + vDisplacement * 2.0;
    float colorT = fract(filmPhase + fresnel * 0.5);

    vec3 edgeColor = iridescentRamp(colorT);

    // === COMPOSE ===
    vec3 color = baseColor;

    // Add specular (always visible for chrome look)
    color += specular;

    // Add iridescent rim - ONLY at extreme edges
    color += edgeColor * edgeMask * fresnel * uIridescence * 1.5;

    // Subtle colored rim highlight at very edge
    float rimFresnel = pow(1.0 - NdotV, 12.0);
    vec3 rimColor = iridescentRamp(fract(colorT + 0.3));
    color += rimColor * rimFresnel * uIridescence * 0.8;

    // Clamp and gamma
    color = min(color, vec3(1.0));
    color = pow(color, vec3(1.0/2.2));

    gl_FragColor = vec4(color, 1.0);
}
