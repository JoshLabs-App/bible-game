shader_type spatial;
render_mode blend_mix, depth_draw_never, cull_disabled, unshaded;

uniform vec3 water_tint : source_color = vec3(0.36, 0.82, 0.92);
uniform vec3 foam_tint : source_color = vec3(0.95, 0.99, 1.0);
uniform float fall_speed = 2.6;

float hash21(vec2 p) {
	p = fract(p * vec2(127.1, 311.7));
	p += dot(p, p + 34.23);
	return fract(p.x * p.y);
}

float vnoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
		mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
		f.y
	);
}

void fragment() {
	vec2 uv = UV;
	float t = TIME * fall_speed;
	float streak1 = vnoise(vec2(uv.x * 9.0, uv.y * 3.5 - t));
	float streak2 = vnoise(vec2(uv.x * 18.0 + 4.2, uv.y * 6.0 - t * 1.45));
	float streaks = streak1 * 0.6 + streak2 * 0.4;

	float top_bottom_foam = smoothstep(0.18, 0.0, uv.y) * 0.55 + smoothstep(0.72, 1.0, uv.y) * 0.85;
	float edge_fade = smoothstep(0.0, 0.14, uv.x) * smoothstep(1.0, 0.86, uv.x);
	float foam_mask = clamp(smoothstep(0.42, 0.78, streaks) + top_bottom_foam, 0.0, 1.0);

	ALBEDO = mix(water_tint, foam_tint, foam_mask);
	ALPHA = clamp((0.58 + foam_mask * 0.38) * edge_fade, 0.0, 0.95);
}
