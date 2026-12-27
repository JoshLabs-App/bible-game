shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back, specular_schlick_ggx;

uniform vec3 shallow_color : source_color = vec3(0.09, 0.56, 0.62);
uniform vec3 deep_color : source_color = vec3(0.03, 0.21, 0.36);
uniform vec3 foam_color : source_color = vec3(0.92, 0.97, 1.0);
uniform float flow_speed = 0.42;
uniform vec2 flow_dir = vec2(0.0, 1.0);
uniform float wave_height = 0.065;
uniform sampler2D DEPTH_TEXTURE : hint_depth_texture, filter_linear_mipmap;

float hash21(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

float noise2d(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	float a = hash21(i);
	float b = hash21(i + vec2(1.0, 0.0));
	float c = hash21(i + vec2(0.0, 1.0));
	float d = hash21(i + vec2(1.0, 1.0));
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
	float v = 0.0;
	float amp = 0.5;
	for (int i = 0; i < 4; i++) {
		v += amp * noise2d(p);
		p *= 2.05;
		amp *= 0.5;
	}
	return v;
}

varying vec3 world_pos;

void vertex() {
	world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float t = TIME * flow_speed;
	float w1 = sin(world_pos.x * 1.4 + t * 2.4) * cos(world_pos.z * 1.1 - t * 1.8);
	float w2 = sin((world_pos.x + world_pos.z) * 2.7 - t * 3.1) * 0.45;
	VERTEX.y += (w1 + w2) * wave_height;
}

void fragment() {
	vec2 dir = normalize(flow_dir + vec2(0.0001));
	vec2 uv1 = world_pos.xz * 0.48 - dir * TIME * flow_speed * 1.6;
	vec2 uv2 = world_pos.xz * 0.85 - dir * TIME * flow_speed * 2.3 + vec2(3.7, 1.9);

	float n1 = fbm(uv1);
	float n2 = fbm(uv2);
	float ripple = (n1 + n2) * 0.5;

	float eps = 0.14;
	float nx = fbm(uv1 + vec2(eps, 0.0)) - fbm(uv1 - vec2(eps, 0.0));
	float nz = fbm(uv1 + vec2(0.0, eps)) - fbm(uv1 - vec2(0.0, eps));
	NORMAL = normalize(VIEW_MATRIX * vec4(normalize(vec3(-nx * 2.2, 1.0, -nz * 2.2)), 0.0)).xyz;

	float depth_raw = texture(DEPTH_TEXTURE, SCREEN_UV).r;
	vec4 upos = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, depth_raw, 1.0);
	float pixel_dist = -upos.z / max(upos.w, 0.0001);
	float water_dist = -VERTEX.z;
	float water_depth = clamp((pixel_dist - water_dist) * 0.55, 0.0, 1.0);

	vec3 col = mix(shallow_color, deep_color, smoothstep(0.05, 0.92, water_depth));
	float shore_foam = (1.0 - smoothstep(0.0, 0.24, water_depth)) * smoothstep(0.38, 0.68, ripple);
	float crest_sparkle = smoothstep(0.66, 0.84, ripple) * 0.35;
	col = mix(col, foam_color, clamp(shore_foam + crest_sparkle, 0.0, 1.0));

	ALBEDO = col;
	METALLIC = 0.08;
	ROUGHNESS = 0.11;
	SPECULAR = 0.78;
	ALPHA = mix(0.76, 0.94, water_depth);
}
