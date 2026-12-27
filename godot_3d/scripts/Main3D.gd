extends Node3D

const CharacterRigHelper = preload("res://scripts/CharacterRigHelper.gd")
const HD2DSpriteHelper = preload("res://scripts/HD2DSpriteHelper.gd")
const SacredWorldBuilder = preload("res://scripts/SacredWorldBuilder.gd")

var cn_font: SystemFont

# 当前视觉风格："3d" = 风格1 真3D骨骼模型版 | "hd2d" = 风格2 Veo电影微缩序列帧版
var render_style := "3d"
var world_env: Environment
var sky_mat_ref: ProceduralSkyMaterial
var sun_light: DirectionalLight3D
var terrain_node: Node3D
var water_node: Node3D
var props_root: Node3D
var primordial_sea_node: MeshInstance3D
var primordial_light_node: OmniLight3D
var primordial_beam_node: MeshInstance3D
var day1_light_prog := 0.0
var day1_light_triggered := false

var cam_pivot: Node3D
var cam: Camera3D
var cam_target_pos := Vector3(-17.5, 1.4, 10.5)
var cam_yaw_deg := 26.0
var cam_pitch_deg := -30.0
var cam_distance := 19.5
var cam_closeup := false
var right_dragging := false

var moses_data: Dictionary = {}
var moses_root: Node3D
var moses_anim: AnimationPlayer
var moses_waypoints: Array[Vector3] = []
var moses_cur_anim := ""
var click_ring: MeshInstance3D

var adam_data: Dictionary = {}
var eve_data: Dictionary = {}
var eden_couple_target := Vector3(23.85, 5.45, 2.4)
var eden_couple_walking := false
var eden_gesture_timer := 0.0

var animal_agents: Array[Dictionary] = []
var flying_doves: Array[Dictionary] = []
var swaying_trees: Array[Node3D] = []
var dual_style_actors: Array[Dictionary] = []

var bush_fx: Dictionary = {}
var bush_ignited := false
var time_elapsed := 0.0

# 剧情阶段：0=何烈山干涸河谷牧羊, 1=看见荆棘被火烧着却未烧毁, 2=领受神呼召与晓谕, 10=创世头一日渊面黑暗, 11=头一日黑暗中显现太初之光, 3=创世记伊甸四河与始祖
var story_step := 0

# 音频系统
var bgm_player: AudioStreamPlayer
var voice_player: AudioStreamPlayer
var sound_enabled := true
var current_bgm_key := ""

# UI 引用
var lbl_brand: Label
var lbl_banner_title: Label
var lbl_banner_sub: Label
var btn_style_toggle: Button
var btn_primary_action: Button
var btn_skip_voice: Button
var btn_cam_zoom: Button
var btn_sound: Button
var quiz_panel: PanelContainer

# 自动化 GPU 截图与实机录屏巡礼状态
var qa_dir := ""
var qa_timer := 0.0
var qa_stage := 0
var demo_tour := false
var demo_timer := 0.0


func _ready() -> void:
	cn_font = SystemFont.new()
	cn_font.font_names = PackedStringArray(["PingFang SC", "Heiti SC", "STHeiti", "Arial Unicode MS"])
	cn_font.antialiasing = TextServer.FONT_ANTIALIASING_GRAY

	_parse_cli_args()
	_setup_environment_and_lights()
	_build_world_and_actors()
	_setup_camera()
	_setup_audio()
	_build_hud()
	_apply_render_style(render_style)

	if qa_dir != "":
		_start_qa_sequence()
	elif demo_tour:
		_start_demo_tour()


func _parse_cli_args() -> void:
	var args := OS.get_cmdline_user_args()
	for i in range(args.size()):
		if args[i] == "--style" and i + 1 < args.size():
			var s := args[i + 1].to_lower()
			if s in ["3d", "hd2d"]:
				render_style = s
		elif args[i] == "--qa-shots" and i + 1 < args.size():
			qa_dir = args[i + 1]
			DirAccess.make_dir_recursive_absolute(qa_dir)
		elif args[i] == "--demo-tour":
			demo_tour = true


func _setup_environment_and_lights() -> void:
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat_ref = sky_mat
	sky_mat.sky_top_color = Color(0.15, 0.35, 0.62)
	sky_mat.sky_horizon_color = Color(0.84, 0.68, 0.48)
	sky_mat.ground_horizon_color = Color(0.56, 0.43, 0.31)
	sky_mat.ground_bottom_color = Color(0.22, 0.17, 0.14)
	sky_mat.sun_angle_max = 26.0

	var sky := Sky.new()
	sky.sky_material = sky_mat

	world_env = Environment.new()
	world_env.background_mode = Environment.BG_SKY
	world_env.sky = sky
	world_env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	world_env.ambient_light_sky_contribution = 0.64
	world_env.ambient_light_energy = 0.56
	world_env.tonemap_mode = Environment.TONE_MAPPER_ACES
	world_env.tonemap_exposure = 0.94
	world_env.glow_enabled = true
	world_env.glow_intensity = 0.36
	world_env.glow_bloom = 0.06
	world_env.ssao_enabled = true
	world_env.fog_enabled = true
	world_env.fog_light_color = Color(0.86, 0.72, 0.54)
	world_env.fog_density = 0.0036
	world_env.fog_sky_affect = 0.20

	var we := WorldEnvironment.new()
	we.environment = world_env
	add_child(we)

	var sun := DirectionalLight3D.new()
	sun_light = sun
	sun.name = "GoldenSun"
	sun.rotation_degrees = Vector3(-42.0, 36.0, 0.0)
	sun.light_color = Color(1.0, 0.92, 0.77)
	sun.light_energy = 1.10
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 110.0
	add_child(sun)


func _build_world_and_actors() -> void:
	terrain_node = SacredWorldBuilder.build_terrain_node()
	add_child(terrain_node)
	water_node = SacredWorldBuilder.build_water_and_waterfalls()
	add_child(water_node)
	props_root = Node3D.new()
	props_root.name = "WorldProps"
	add_child(props_root)
	swaying_trees = SacredWorldBuilder.populate_scenery_props(props_root)
	_build_primordial_day1_stage()

	bush_fx = SacredWorldBuilder.build_burning_bush_node()
	props_root.add_child(bush_fx["root"])
	_add_3d_label(bush_fx["root"], "何烈山 · 烧着荆棘却未烧毁的火焰 (出 3:2)", Vector3(0, 2.05, 0), Color(1.0, 0.88, 0.44), 30)

	click_ring = MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 0.42
	torus.outer_radius = 0.58
	click_ring.mesh = torus
	var rmat := StandardMaterial3D.new()
	rmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	rmat.albedo_color = Color(1.0, 0.86, 0.28, 0.9)
	rmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	click_ring.material_override = rmat
	click_ring.visible = false
	add_child(click_ring)

	# 1. 摩西（出 3:1; 4:2）：身着简朴旷野牧人粗毛织袍与头巾，手持朴素天然木牧羊杖（零魔法发光）
	moses_data = CharacterRigHelper.setup_humanoid("res://assets/models/moses_king.glb", "moses", true)
	moses_root = moses_data["root"]
	moses_anim = moses_data["anim"]
	var moses_hd2d := HD2DSpriteHelper.create_hd2d_sprite("moses", 2.08, 0.0)
	moses_root.add_child(moses_hd2d)
	moses_data["visual_hd2d"] = moses_hd2d
	dual_style_actors.append(moses_data)

	var mx := -17.5
	var mz := 11.4
	moses_root.position = Vector3(mx, SacredWorldBuilder.get_terrain_height(mx, mz), mz)
	moses_root.rotation_degrees.y = 24.0
	props_root.add_child(moses_root)
	_play_moses_anim("Idle_Sword")
	_add_3d_label(moses_root, "摩西 · 旷野牧羊人 (执天然木杖)", Vector3(0, 2.35, 0), Color(1.0, 0.94, 0.70), 30)

	# 干涸河谷旁的可选经文印证岩标
	var stele_marker := Node3D.new()
	stele_marker.position = Vector3(-14.2, SacredWorldBuilder.get_terrain_height(-14.2, 5.2), 5.2)
	props_root.add_child(stele_marker)
	_add_3d_label(stele_marker, "◆ 选做经文问答 (可随时跳过)", Vector3(0, 2.2, 0), Color(0.65, 0.90, 1.0), 26)

	# 2. 伊甸园未堕落前始祖（创 1:27; 2:25）：无裁剪长袍/无王冠/无皮凉鞋，园中自然枝叶与晨光含蓄遮映，独立并肩！
	adam_data = CharacterRigHelper.setup_humanoid("res://assets/models/moses_king.glb", "adam", false)
	var adam_root: Node3D = adam_data["root"]
	var adam_hd2d := HD2DSpriteHelper.create_hd2d_sprite("adam", 2.02, 0.3)
	adam_root.add_child(adam_hd2d)
	adam_data["visual_hd2d"] = adam_hd2d
	dual_style_actors.append(adam_data)
	adam_root.position = Vector3(22.1, SacredWorldBuilder.get_terrain_height(22.1, 2.4), 2.4)
	adam_root.rotation_degrees.y = 18.0
	props_root.add_child(adam_root)
	_add_3d_label(adam_root, "亚当 · 男", Vector3(0, 2.25, 0), Color(0.78, 0.98, 0.80), 30)

	eve_data = CharacterRigHelper.setup_humanoid("res://assets/models/moses_king.glb", "eve", false)
	var eve_root: Node3D = eve_data["root"]
	var eve_hd2d := HD2DSpriteHelper.create_hd2d_sprite("eve", 1.96, 1.1)
	eve_root.add_child(eve_hd2d)
	eve_data["visual_hd2d"] = eve_hd2d
	dual_style_actors.append(eve_data)
	eve_root.position = Vector3(25.6, SacredWorldBuilder.get_terrain_height(25.6, 2.4), 2.4)
	eve_root.rotation_degrees.y = -18.0
	props_root.add_child(eve_root)
	_add_3d_label(eve_root, "夏娃 · 女", Vector3(0, 2.25, 0), Color(1.0, 0.86, 0.90), 30)

	# 始祖脚前散生的自然园中花叶前景簇（加强创 2:25 自然枝叶前景端庄构图）
	SacredWorldBuilder._spawn_prop(props_root, "res://assets/models/flowers.glb", 22.1, 3.05, Vector3(1.4, 1.35, 1.4), 15.0)
	SacredWorldBuilder._spawn_prop(props_root, "res://assets/models/flowers.glb", 25.6, 3.05, Vector3(1.4, 1.35, 1.4), -25.0)

	var tol_marker := Node3D.new()
	tol_marker.position = Vector3(24.0, SacredWorldBuilder.get_terrain_height(24.0, -2.4), -2.4)
	props_root.add_child(tol_marker)
	_add_3d_label(tol_marker, "生命树 · 伊甸四道河源 (创 2:9-10)", Vector3(0, 8.6, 0), Color(1.0, 0.92, 0.48), 34)

	# 3. 何烈山干涸砾石河谷（Wadi）：摩西牧养叶忒罗的羊群（出 3:1，仅放牧绵羊群）
	var sheep_scale := Vector3(0.25, 0.20, 0.25)
	var sinai_sheep_homes := [
		Vector2(-19.6, 13.4), Vector2(-15.6, 10.2), Vector2(-21.0, 10.6), Vector2(-14.6, 14.2), Vector2(-18.2, 15.0)
	]
	for i in range(sinai_sheep_homes.size()):
		_spawn_wandering_animal("res://assets/models/sheep_woolly.glb", "sheep", 1.12, sheep_scale, sinai_sheep_homes[i], 2.8, Color(0.98, 0.95, 0.88), float(i) * 1.3)

	# 4. 伊甸园野生走兽（创 1:24-25; 2:19）：雄鹿、梅花鹿与绵羊在园中自主漫步与低头吃草
	_spawn_wandering_animal("res://assets/models/stag.glb", "stag", 1.66, Vector3(0.32, 0.32, 0.32), Vector2(18.8, 1.0), 2.5, Color(1, 1, 1), 0.4)
	_spawn_wandering_animal("res://assets/models/deer.glb", "stag", 1.48, Vector3(0.30, 0.30, 0.30), Vector2(20.4, -1.0), 2.5, Color(1.0, 0.95, 0.90), 1.9)
	_spawn_wandering_animal("res://assets/models/stag.glb", "stag", 1.62, Vector3(0.31, 0.31, 0.31), Vector2(29.0, 0.8), 2.5, Color(1.0, 0.97, 0.92), 1.1)
	_spawn_wandering_animal("res://assets/models/sheep_woolly.glb", "sheep", 1.12, sheep_scale, Vector2(27.4, 4.3), 2.1, Color(1.0, 0.98, 0.94), 0.2)
	_spawn_wandering_animal("res://assets/models/sheep_woolly.glb", "sheep", 1.10, sheep_scale, Vector2(20.2, 4.5), 2.1, Color(1.0, 0.98, 0.94), 2.1)

	# 5. 伊甸园高空振翅飞鸟（创 1:20; 2:19）
	_spawn_flying_dove(Vector3(24.0, 11.8, 0.0), 8.5, 0.52, 0.0)
	_spawn_flying_dove(Vector3(24.0, 13.2, 0.0), 11.0, 0.44, 2.2)


func _spawn_wandering_animal(path_3d: String, hd2d_key: String, hd2d_h: float, sc: Vector3, home_xz: Vector2, radius: float, tint: Color, phase: float) -> void:
	var d := CharacterRigHelper.setup_animal(path_3d, sc, tint)
	var r: Node3D = d["root"]
	var hd2d_spr := HD2DSpriteHelper.create_hd2d_sprite(hd2d_key, hd2d_h, phase, tint)
	r.add_child(hd2d_spr)
	d["visual_hd2d"] = hd2d_spr
	dual_style_actors.append(d)

	r.position = Vector3(home_xz.x, SacredWorldBuilder.get_terrain_height(home_xz.x, home_xz.y), home_xz.y)
	r.rotation_degrees.y = phase * 95.0
	props_root.add_child(r)

	var ap: AnimationPlayer = d["anim"]
	var start_eating := fmod(phase, 2.0) < 1.0
	if ap != null:
		if start_eating and ap.has_animation("AnimalArmature|Eating"):
			ap.play("AnimalArmature|Eating")
		elif ap.has_animation("AnimalArmature|Walk"):
			ap.play("AnimalArmature|Walk")

	var target_xz := home_xz + Vector2(cos(phase * 2.1), sin(phase * 2.1)) * (radius * 0.75)
	animal_agents.append({
		"root": r,
		"anim": ap,
		"hd2d": hd2d_spr,
		"home": home_xz,
		"radius": radius,
		"state": "eat" if start_eating else "walk",
		"timer": 1.8 + fmod(phase * 1.7, 2.8),
		"target": target_xz,
		"phase": phase,
	})


func _spawn_flying_dove(center: Vector3, radius: float, angular_speed: float, phase: float) -> void:
	var d := CharacterRigHelper.setup_animal("res://assets/models/dove_stork.glb", Vector3.ONE * 0.009, Color(1.0, 1.0, 1.0))
	var r: Node3D = d["root"]
	props_root.add_child(r)
	var ap: AnimationPlayer = d["anim"]
	if ap != null and ap.has_animation("storkFly_B_"):
		ap.play("storkFly_B_", -1, 1.25)
	flying_doves.append({
		"root": r,
		"center": center,
		"radius": radius,
		"speed": angular_speed,
		"angle": phase,
	})


func _apply_render_style(style: String) -> void:
	render_style = style
	var is_hd2d := (render_style == "hd2d")
	for actor in dual_style_actors:
		var v3d := actor.get("visual_3d") as Node3D
		var vhd := actor.get("visual_hd2d") as Node3D
		if v3d != null:
			v3d.visible = not is_hd2d
		if vhd != null:
			vhd.visible = is_hd2d

	if cam != null and cam.attributes is CameraAttributesPractical:
		var attr := cam.attributes as CameraAttributesPractical
		attr.dof_blur_far_enabled = false
		attr.dof_blur_near_enabled = false

	if lbl_brand != null:
		lbl_brand.text = (
			"  创世记：何烈山呼召、太初之光与伊甸四河  |  【风格 2：HD-2D 电影微缩真动作版】"
			if is_hd2d else
			"  创世记：何烈山呼召、太初之光与伊甸四河  |  【风格 1：Godot 4 真 3D 骨骼模型版】"
		)
	if btn_style_toggle != null:
		btn_style_toggle.text = (
			"✦ 当前：2 HD-2D微缩 ⇄ 点此切【1 真3D骨骼】"
			if is_hd2d else
			"✦ 当前：1 真3D骨骼 ⇄ 点此切【2 HD-2D微缩】"
		)


func _toggle_render_style() -> void:
	_apply_render_style("hd2d" if render_style == "3d" else "3d")


func _setup_camera() -> void:
	cam_pivot = Node3D.new()
	cam_pivot.name = "CameraRig"
	cam_pivot.position = cam_target_pos
	add_child(cam_pivot)

	cam = Camera3D.new()
	cam.fov = 42.0
	cam.near = 0.15
	cam.far = 260.0

	var attr := CameraAttributesPractical.new()
	attr.dof_blur_far_distance = 36.0
	attr.dof_blur_far_transition = 20.0
	attr.dof_blur_near_distance = 3.0
	attr.dof_blur_near_transition = 1.6
	attr.dof_blur_amount = 0.045
	cam.attributes = attr

	cam_pivot.add_child(cam)
	_apply_camera_spherical()


func _apply_camera_spherical() -> void:
	var yaw := deg_to_rad(cam_yaw_deg)
	var pitch := deg_to_rad(cam_pitch_deg)
	var offset := Vector3(
		sin(yaw) * cos(pitch),
		-sin(pitch),
		cos(yaw) * cos(pitch)
	) * cam_distance
	cam.position = offset
	cam.look_at(cam_pivot.global_position + Vector3(0, 0.9, 0), Vector3.UP)


func _setup_audio() -> void:
	bgm_player = AudioStreamPlayer.new()
	bgm_player.volume_db = -10.5
	add_child(bgm_player)

	voice_player = AudioStreamPlayer.new()
	voice_player.volume_db = -2.0
	voice_player.finished.connect(_on_voice_finished)
	add_child(voice_player)

	if qa_dir == "" and not demo_tour:
		_switch_bgm("res://assets/audio/bgm_sinai.mp3")


func _switch_bgm(res_path: String) -> void:
	if current_bgm_key == res_path:
		return
	current_bgm_key = res_path
	var stream := load(res_path) as AudioStreamMP3
	if stream != null:
		stream.loop = true
		bgm_player.stream = stream
		if sound_enabled and qa_dir == "" and not demo_tour:
			bgm_player.play()


func _play_voice_clip(res_path: String) -> void:
	if not sound_enabled or qa_dir != "" or demo_tour:
		return
	var stream := load(res_path) as AudioStreamMP3
	if stream != null:
		bgm_player.volume_db = -20.0
		voice_player.stream = stream
		voice_player.play()
		if btn_skip_voice != null:
			btn_skip_voice.visible = true


func _on_voice_finished() -> void:
	bgm_player.volume_db = -10.5
	if btn_skip_voice != null:
		btn_skip_voice.visible = false


func _ignite_burning_bush() -> void:
	bush_ignited = true
	(bush_fx["flames"] as GPUParticles3D).emitting = true
	(bush_fx["sparks"] as GPUParticles3D).emitting = true
	(bush_fx["light"] as OmniLight3D).light_energy = 4.2


func _conclude_burning_bush() -> void:
	# 出 3:2-5 为向摩西展示异象呼召他时荆棘被火烧着却未烧毁；显现完毕即进入创世启示叙事，此火并非永恒不灭
	bush_ignited = false
	(bush_fx["flames"] as GPUParticles3D).emitting = false
	(bush_fx["sparks"] as GPUParticles3D).emitting = false
	(bush_fx["light"] as OmniLight3D).light_energy = 0.0


func _build_primordial_day1_stage() -> void:
	# 创 1:1-5 头一日专属深渊水面与太初之光舞台（启用时隐藏一切第三日才有的山崖陆地与树木）
	primordial_sea_node = MeshInstance3D.new()
	primordial_sea_node.name = "PrimordialAbyssWaters"
	var plane := PlaneMesh.new()
	plane.size = Vector2(260.0, 260.0)
	plane.subdivide_width = 120
	plane.subdivide_depth = 120
	primordial_sea_node.mesh = plane

	var p_shader := Shader.new()
	p_shader.code = """
shader_type spatial;
render_mode specular_schlick_ggx;
uniform float light_prog : hint_range(0.0, 1.0) = 0.0;
varying vec3 world_p;
void vertex() {
	float t = TIME * 0.9;
	float w1 = sin(VERTEX.x * 0.35 + t) * cos(VERTEX.z * 0.28 - t * 0.7) * 0.24;
	float w2 = sin(VERTEX.x * 0.85 - t * 1.4 + VERTEX.z * 0.65) * 0.09;
	VERTEX.y += w1 + w2;
	NORMAL = normalize(vec3(-cos(VERTEX.x * 0.35 + t) * 0.14, 1.0, -sin(VERTEX.z * 0.28 - t * 0.7) * 0.14));
	world_p = VERTEX;
}
void fragment() {
	float split_mask = smoothstep(14.0, -16.0, world_p.x) * light_prog;
	ALBEDO = mix(vec3(0.004, 0.008, 0.018), vec3(0.035, 0.045, 0.065), split_mask);
	ROUGHNESS = mix(0.26, 0.11, split_mask);
	METALLIC = 0.12;
	SPECULAR = 0.92;
}
"""
	var smat := ShaderMaterial.new()
	smat.shader = p_shader
	primordial_sea_node.material_override = smat
	primordial_sea_node.visible = false
	add_child(primordial_sea_node)

	primordial_light_node = OmniLight3D.new()
	primordial_light_node.name = "PrimordialFirstLight"
	primordial_light_node.position = Vector3(-16.0, 13.5, -18.0)
	primordial_light_node.light_color = Color(1.0, 0.96, 0.84)
	primordial_light_node.light_energy = 0.0
	primordial_light_node.omni_range = 85.0
	primordial_light_node.omni_attenuation = 0.75
	primordial_light_node.visible = false
	add_child(primordial_light_node)

	primordial_beam_node = MeshInstance3D.new()
	var quad := QuadMesh.new()
	quad.size = Vector2(96.0, 48.0)
	primordial_beam_node.mesh = quad
	var beam_shader := Shader.new()
	beam_shader.code = """
shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never;
uniform float alpha_scale : hint_range(0.0, 1.0) = 0.0;
void fragment() {
	vec2 p = UV * 2.0 - 1.0;
	// 柔和无边界太初光晕（在 p=±1 边界处衰减至 0，彻底消除矩形裁切边与球形太阳轮廓）
	float edge_fade = smoothstep(1.0, 0.25, abs(p.x)) * smoothstep(1.0, 0.20, abs(p.y));
	float horiz = exp(-pow((p.x + 0.22) * 1.85, 2.0));
	float vert = exp(-pow(p.y * 2.15, 2.0));
	float glow = horiz * vert * edge_fade;
	ALBEDO = vec3(1.0, 0.96, 0.84) * glow * 1.45 * alpha_scale;
	ALPHA = clamp(glow * alpha_scale, 0.0, 1.0);
}
"""
	var bmat := ShaderMaterial.new()
	bmat.shader = beam_shader
	primordial_beam_node.material_override = bmat
	primordial_beam_node.position = Vector3(-4.0, 8.5, -26.0)
	primordial_beam_node.visible = false
	add_child(primordial_beam_node)


func _set_world_daylight_mode(is_primordial_abyss: bool) -> void:
	if terrain_node != null:
		terrain_node.visible = not is_primordial_abyss
	if water_node != null:
		water_node.visible = not is_primordial_abyss
	if props_root != null:
		props_root.visible = not is_primordial_abyss
	if primordial_sea_node != null:
		primordial_sea_node.visible = is_primordial_abyss
	if primordial_light_node != null:
		primordial_light_node.visible = is_primordial_abyss
	if primordial_beam_node != null:
		primordial_beam_node.visible = is_primordial_abyss

	if is_primordial_abyss:
		if sun_light != null:
			sun_light.visible = false
		if sky_mat_ref != null:
			sky_mat_ref.sky_top_color = Color(0.002, 0.004, 0.010)
			sky_mat_ref.sky_horizon_color = Color(0.005, 0.009, 0.020)
			sky_mat_ref.ground_horizon_color = Color(0.003, 0.006, 0.014)
			sky_mat_ref.ground_bottom_color = Color(0.001, 0.002, 0.006)
		world_env.ambient_light_energy = 0.04
		world_env.fog_light_color = Color(0.01, 0.015, 0.03)
		world_env.fog_density = 0.0018
	else:
		if sun_light != null:
			sun_light.visible = true
		if sky_mat_ref != null:
			sky_mat_ref.sky_top_color = Color(0.15, 0.35, 0.62)
			sky_mat_ref.sky_horizon_color = Color(0.84, 0.68, 0.48)
			sky_mat_ref.ground_horizon_color = Color(0.56, 0.43, 0.31)
			sky_mat_ref.ground_bottom_color = Color(0.22, 0.17, 0.14)
		world_env.ambient_light_energy = 0.56
		world_env.fog_light_color = Color(0.86, 0.72, 0.54)
		world_env.fog_density = 0.0036


func _update_primordial_day1(dt: float) -> void:
	if story_step != 10 and story_step != 11:
		return
	var target_p := 1.0 if day1_light_triggered else 0.0
	day1_light_prog = move_toward(day1_light_prog, target_p, dt * 0.85)
	if primordial_sea_node != null and primordial_sea_node.material_override is ShaderMaterial:
		(primordial_sea_node.material_override as ShaderMaterial).set_shader_parameter("light_prog", day1_light_prog)
	if primordial_light_node != null:
		primordial_light_node.light_energy = day1_light_prog * 14.5
	if primordial_beam_node != null and primordial_beam_node.material_override is ShaderMaterial:
		(primordial_beam_node.material_override as ShaderMaterial).set_shader_parameter("alpha_scale", day1_light_prog * 0.92)
	if sky_mat_ref != null:
		sky_mat_ref.sky_horizon_color = Color(0.005, 0.009, 0.020).lerp(Color(0.32, 0.25, 0.15), day1_light_prog * 0.65)


func _process(dt: float) -> void:
	time_elapsed += dt

	if qa_dir != "":
		_update_qa_sequence(dt)
	elif demo_tour:
		_update_demo_tour(dt)

	_update_moses_movement(dt)
	_update_eden_couple(dt)
	_update_animals(dt)
	_update_flying_doves(dt)
	_update_wind_trees(dt)
	_update_burning_bush_light()
	_update_primordial_day1(dt)

	if qa_dir == "" and not demo_tour:
		_handle_keyboard_orbit_and_move(dt)
		cam_pivot.position = cam_pivot.position.lerp(cam_target_pos, clampf(dt * 5.0, 0.0, 1.0))
		_apply_camera_spherical()


func _update_moses_movement(dt: float) -> void:
	var m_hd2d := moses_data.get("visual_hd2d") as AnimatedSprite3D
	if moses_waypoints.size() > 0:
		var target := moses_waypoints[0]
		var cur := moses_root.position
		var flat_delta := Vector2(target.x - cur.x, target.z - cur.z)
		var dist := flat_delta.length()
		if dist < 0.32:
			moses_waypoints.remove_at(0)
			if moses_waypoints.is_empty():
				click_ring.visible = false
				if m_hd2d != null:
					m_hd2d.position.y = 0.0
				_on_moses_arrived()
		else:
			var speed := 4.4 if dist > 7.5 else 3.1
			var step_dir := flat_delta / dist
			var nx := cur.x + step_dir.x * speed * dt
			var nz := cur.z + step_dir.y * speed * dt
			var ny := SacredWorldBuilder.get_terrain_height(nx, nz)
			moses_root.position = Vector3(nx, ny, nz)

			var desired_yaw := atan2(step_dir.x, step_dir.y)
			moses_root.rotation.y = lerp_angle(moses_root.rotation.y, desired_yaw, clampf(dt * 10.0, 0.0, 1.0))
			_play_moses_anim("Run" if speed > 3.8 else "Walk")

			if m_hd2d != null:
				m_hd2d.position.y = abs(sin(time_elapsed * 11.0)) * 0.06
				var cam_right := Vector2(cos(deg_to_rad(cam_yaw_deg)), -sin(deg_to_rad(cam_yaw_deg)))
				m_hd2d.flip_h = step_dir.dot(cam_right) > 0.12

			if qa_dir == "" and not demo_tour:
				cam_target_pos = moses_root.position + Vector3(0, 0.6, 0)
	elif m_hd2d != null:
		m_hd2d.position.y = 0.0


func _on_moses_arrived() -> void:
	_play_moses_anim("Idle_Sword")

	var p2 := Vector2(moses_root.position.x, moses_root.position.z)
	if story_step == 0 and p2.distance_to(Vector2(-19.5, 6.0)) < 3.5:
		story_step = 1
		_ignite_burning_bush()
		if qa_dir == "" and not demo_tour:
			cam_target_pos = Vector3(-22.5, 6.5, -12.0)
		_play_voice_clip("res://assets/audio/sinai_01.mp3")
		_refresh_hud_texts(
			"出埃及记 3:2–3 · 荒漠荆棘被火烧着，却没有烧毁！",
			"摩西说：「我要过去看这大异象，这荆棘为何没有烧坏呢？」点击右侧按钮派摩西沿花岗岩山脊牧道上前观看。",
			"② 派摩西走近何烈山荆棘丛观看异象 ›"
		)
	elif story_step <= 1 and p2.distance_to(SacredWorldBuilder.SINAI_SUMMIT_POS) < 4.2:
		story_step = 2
		_ignite_burning_bush()
		_play_voice_clip("res://assets/audio/sinai_03.mp3")
		_refresh_hud_texts(
			"出埃及记 3:4–5 · 神从荆棘里呼叫摩西（在向摩西展示异象这一刻，荆棘被火烧着却没有烧毁）",
			"显现呼召完毕后此火并非永恒图腾，而是转入神向摩西晓谕《创世记》起初创造——点击右侧按钮进入「头一日：在黑暗中要有光」！",
			"③ 进入创世记 1:1–5 · 观看渊面黑暗与太初之光 ›"
		)


func _play_moses_anim(anim_name: String) -> void:
	if moses_anim == null or moses_cur_anim == anim_name:
		return
	if moses_anim.has_animation(anim_name):
		moses_cur_anim = anim_name
		moses_anim.play(anim_name, 0.22)


func _update_eden_couple(dt: float) -> void:
	var adam_root: Node3D = adam_data["root"]
	var eve_root: Node3D = eve_data["root"]
	var adam_ap: AnimationPlayer = adam_data.get("anim")
	var eve_ap: AnimationPlayer = eve_data.get("anim")
	var adam_hd2d := adam_data.get("visual_hd2d") as AnimatedSprite3D
	var eve_hd2d := eve_data.get("visual_hd2d") as AnimatedSprite3D

	if eden_couple_walking:
		var cur_mid := (adam_root.position + eve_root.position) * 0.5
		var delta := Vector2(eden_couple_target.x - cur_mid.x, eden_couple_target.z - cur_mid.z)
		var d := delta.length()
		if d < 0.35:
			eden_couple_walking = false
			click_ring.visible = false
			if adam_ap != null and adam_ap.has_animation("Idle_Neutral"):
				adam_ap.play("Idle_Neutral", 0.25)
			if eve_ap != null and eve_ap.has_animation("Idle_Neutral"):
				eve_ap.play("Idle_Neutral", 0.25)
			if adam_hd2d != null:
				adam_hd2d.position.y = 0.0
			if eve_hd2d != null:
				eve_hd2d.position.y = 0.0
		else:
			var dir := delta / d
			var nmid_x := cur_mid.x + dir.x * 2.4 * dt
			var nmid_z := cur_mid.z + dir.y * 2.4 * dt
			var ax := nmid_x - 1.65
			var az := nmid_z
			var ex := nmid_x + 1.65
			var ez := nmid_z
			adam_root.position = Vector3(ax, SacredWorldBuilder.get_terrain_height(ax, az), az)
			eve_root.position = Vector3(ex, SacredWorldBuilder.get_terrain_height(ex, ez), ez)
			var yaw := atan2(dir.x, dir.y)
			adam_root.rotation.y = lerp_angle(adam_root.rotation.y, yaw, clampf(dt * 8.0, 0.0, 1.0))
			eve_root.rotation.y = lerp_angle(eve_root.rotation.y, yaw, clampf(dt * 8.0, 0.0, 1.0))
			if adam_ap != null and adam_ap.current_animation != "Walk":
				adam_ap.play("Walk", 0.2)
			if eve_ap != null and eve_ap.current_animation != "Walk":
				eve_ap.play("Walk", 0.2)
			if adam_hd2d != null:
				adam_hd2d.position.y = abs(sin(time_elapsed * 9.5)) * 0.06
			if eve_hd2d != null:
				eve_hd2d.position.y = abs(sin(time_elapsed * 9.5 + 1.2)) * 0.06
		return

	eden_gesture_timer += dt
	if eden_gesture_timer > 4.6:
		eden_gesture_timer = 0.0
		if adam_ap != null and adam_ap.has_animation("Wave"):
			adam_ap.play("Wave", 0.25)
			adam_ap.queue("Idle_Neutral")
		if eve_ap != null and eve_ap.has_animation("Interact"):
			eve_ap.play("Interact", 0.25)
			eve_ap.queue("Idle_Neutral")


func _update_animals(dt: float) -> void:
	var cam_right := Vector2(cos(deg_to_rad(cam_yaw_deg)), -sin(deg_to_rad(cam_yaw_deg)))
	for ag in animal_agents:
		ag["timer"] = float(ag["timer"]) - dt
		var r: Node3D = ag["root"]
		var ap: AnimationPlayer = ag["anim"]
		var hd2d := ag["hd2d"] as AnimatedSprite3D
		var state: String = ag["state"]
		var ph: float = ag["phase"]

		if state == "walk":
			var tgt: Vector2 = ag["target"]
			var cur2 := Vector2(r.position.x, r.position.z)
			var delta := tgt - cur2
			var d := delta.length()
			if d < 0.25 or float(ag["timer"]) <= 0.0:
				ag["state"] = "eat"
				ag["timer"] = randf_range(2.6, 5.2)
				if ap != null and ap.has_animation("AnimalArmature|Eating"):
					ap.play("AnimalArmature|Eating", 0.3)
				if hd2d != null:
					hd2d.position.y = 0.0
			else:
				var dir := delta / d
				var nx := cur2.x + dir.x * 1.12 * dt
				var nz := cur2.y + dir.y * 1.12 * dt
				r.position = Vector3(nx, SacredWorldBuilder.get_terrain_height(nx, nz), nz)
				r.rotation.y = lerp_angle(r.rotation.y, atan2(dir.x, dir.y), clampf(dt * 6.0, 0.0, 1.0))
				if hd2d != null:
					hd2d.position.y = abs(sin(time_elapsed * 8.5 + ph)) * 0.045
					hd2d.flip_h = dir.dot(cam_right) > 0.12
		else:
			if float(ag["timer"]) <= 0.0:
				var home: Vector2 = ag["home"]
				var rad: float = ag["radius"]
				var ang := randf() * TAU
				ag["target"] = home + Vector2(cos(ang), sin(ang)) * randf_range(rad * 0.35, rad)
				ag["state"] = "walk"
				ag["timer"] = randf_range(2.5, 4.8)
				if ap != null and ap.has_animation("AnimalArmature|Walk"):
					ap.play("AnimalArmature|Walk", 0.3)


func _update_flying_doves(dt: float) -> void:
	for dv in flying_doves:
		var ang: float = float(dv["angle"]) + float(dv["speed"]) * dt
		dv["angle"] = ang
		var c: Vector3 = dv["center"]
		var rad: float = dv["radius"]
		var nx := c.x + cos(ang) * rad
		var nz := c.z + sin(ang) * rad
		var ny := c.y + sin(ang * 2.0) * 0.55
		var r: Node3D = dv["root"]
		var tangent := Vector2(-sin(ang), cos(ang))
		r.position = Vector3(nx, ny, nz)
		r.rotation.y = atan2(tangent.x, tangent.y)
		r.rotation.z = -0.18


func _update_wind_trees(_dt: float) -> void:
	for i in range(swaying_trees.size()):
		var t := swaying_trees[i]
		if is_instance_valid(t):
			t.rotation.z = sin(time_elapsed * 1.35 + float(i) * 0.9) * 0.032
			t.rotation.x = cos(time_elapsed * 1.05 + float(i) * 1.2) * 0.024


func _update_burning_bush_light() -> void:
	if bush_ignited and bush_fx.has("light"):
		var l := bush_fx["light"] as OmniLight3D
		l.light_energy = 4.2 + sin(time_elapsed * 9.5) * 0.70 + cos(time_elapsed * 15.3) * 0.35


func _handle_keyboard_orbit_and_move(dt: float) -> void:
	if Input.is_key_pressed(KEY_Q):
		cam_yaw_deg -= 68.0 * dt
	if Input.is_key_pressed(KEY_E):
		cam_yaw_deg += 68.0 * dt

	var mv := Vector2.ZERO
	if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP):
		mv.y -= 1.0
	if Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN):
		mv.y += 1.0
	if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT):
		mv.x -= 1.0
	if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT):
		mv.x += 1.0

	if mv.length() > 0.05:
		mv = mv.normalized().rotated(-deg_to_rad(cam_yaw_deg))
		if story_step == 3:
			cam_target_pos.x = clampf(cam_target_pos.x + mv.x * 6.5 * dt, 8.0, 40.0)
			cam_target_pos.z = clampf(cam_target_pos.z + mv.y * 6.5 * dt, -16.0, 16.0)
		else:
			moses_waypoints.clear()
			click_ring.visible = false
			var nx: float = clampf(moses_root.position.x + mv.x * 3.8 * dt, -44.0, 4.0)
			var nz: float = clampf(moses_root.position.z + mv.y * 3.8 * dt, -38.0, 36.0)
			var ny := SacredWorldBuilder.get_terrain_height(nx, nz)
			if ny > 0.5:
				moses_root.position = Vector3(nx, ny, nz)
				moses_root.rotation.y = lerp_angle(moses_root.rotation.y, atan2(mv.x, mv.y), clampf(dt * 10.0, 0.0, 1.0))
				cam_target_pos = moses_root.position + Vector3(0, 0.6, 0)
				_play_moses_anim("Walk")
	elif moses_waypoints.is_empty() and moses_cur_anim in ["Walk", "Run"]:
		_play_moses_anim("Idle_Sword")


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		if (event as InputEventKey).keycode == KEY_TAB:
			_toggle_render_style()
	elif event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_RIGHT:
			right_dragging = mb.pressed
		elif mb.button_index == MOUSE_BUTTON_WHEEL_UP and mb.pressed:
			cam_distance = clampf(cam_distance * 0.90, 5.5, 42.0)
		elif mb.button_index == MOUSE_BUTTON_WHEEL_DOWN and mb.pressed:
			cam_distance = clampf(cam_distance * 1.11, 5.5, 42.0)
		elif mb.button_index == MOUSE_BUTTON_LEFT and mb.pressed:
			_raycast_ground_click(mb.position)
	elif event is InputEventMouseMotion and right_dragging:
		var mm := event as InputEventMouseMotion
		cam_yaw_deg -= mm.relative.x * 0.28
		cam_pitch_deg = clampf(cam_pitch_deg - mm.relative.y * 0.22, -68.0, -14.0)


func _raycast_ground_click(screen_pos: Vector2) -> void:
	var from := cam.project_ray_origin(screen_pos)
	var to := from + cam.project_ray_normal(screen_pos) * 180.0
	var query := PhysicsRayQueryParameters3D.create(from, to)
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	if hit.has("position"):
		var hp: Vector3 = hit["position"]
		if hp.y > 0.05:
			click_ring.position = hp + Vector3(0, 0.08, 0)
			click_ring.visible = true
			cam_target_pos = hp + Vector3(0, 0.6, 0)
			if story_step == 3 and hp.x > 6.0:
				eden_couple_target = Vector3(clampf(hp.x, 16.5, 31.5), hp.y, clampf(hp.z, -8.5, 9.5))
				eden_couple_walking = true
			elif hp.x <= 5.5:
				moses_root.visible = true
				moses_waypoints = [hp]


func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)

	var theme := Theme.new()
	theme.default_font = cn_font
	theme.default_font_size = 14

	var root_ui := Control.new()
	root_ui.set_anchors_preset(Control.PRESET_FULL_RECT)
	root_ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root_ui.theme = theme
	layer.add_child(root_ui)

	var top_bar := PanelContainer.new()
	top_bar.set_anchors_preset(Control.PRESET_TOP_WIDE)
	top_bar.offset_left = 12
	top_bar.offset_right = -12
	top_bar.offset_top = 10
	top_bar.offset_bottom = 64
	top_bar.add_theme_stylebox_override("panel", _make_panel_style(Color(0.07, 0.09, 0.14, 0.92), Color(0.86, 0.68, 0.32)))
	root_ui.add_child(top_bar)

	var top_hbox := HBoxContainer.new()
	top_hbox.add_theme_constant_override("separation", 8)
	top_bar.add_child(top_hbox)

	lbl_brand = Label.new()
	lbl_brand.text = "  创世记：何烈山呼召与伊甸四河"
	lbl_brand.add_theme_color_override("font_color", Color(1.0, 0.92, 0.62))
	lbl_brand.add_theme_font_size_override("font_size", 15)
	lbl_brand.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top_hbox.add_child(lbl_brand)

	btn_style_toggle = _make_styled_btn("✦ 切换画风 (Tab)", true)
	btn_style_toggle.pressed.connect(_toggle_render_style)
	top_hbox.add_child(btn_style_toggle)

	var btn_sinai := _make_styled_btn("① 何烈山异象", false)
	btn_sinai.pressed.connect(func(): _focus_realm_sinai())
	top_hbox.add_child(btn_sinai)

	var btn_day1 := _make_styled_btn("② 黑暗中要有光", false)
	btn_day1.pressed.connect(func(): _focus_realm_day1_abyss())
	top_hbox.add_child(btn_day1)

	var btn_eden := _make_styled_btn("③ 伊甸四河", false)
	btn_eden.pressed.connect(func(): _focus_realm_eden())
	top_hbox.add_child(btn_eden)

	btn_cam_zoom = _make_styled_btn("拉近特写", false)
	btn_cam_zoom.pressed.connect(func():
		cam_closeup = not cam_closeup
		cam_distance = 7.8 if cam_closeup else 19.5
		cam_pitch_deg = -19.0 if cam_closeup else -30.0
		btn_cam_zoom.text = "恢复全景" if cam_closeup else "拉近特写"
	)
	top_hbox.add_child(btn_cam_zoom)

	var btn_quiz := _make_styled_btn("选做问答", false)
	btn_quiz.pressed.connect(func(): quiz_panel.visible = true)
	top_hbox.add_child(btn_quiz)

	btn_sound = _make_styled_btn("配乐:开", false)
	btn_sound.pressed.connect(func():
		sound_enabled = not sound_enabled
		btn_sound.text = "配乐:开" if sound_enabled else "静音"
		if not sound_enabled:
			bgm_player.stop()
			voice_player.stop()
		else:
			bgm_player.play()
	)
	top_hbox.add_child(btn_sound)

	var bot_bar := PanelContainer.new()
	bot_bar.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	bot_bar.offset_left = 16
	bot_bar.offset_right = -16
	bot_bar.offset_top = -114
	bot_bar.offset_bottom = -12
	bot_bar.add_theme_stylebox_override("panel", _make_panel_style(Color(0.06, 0.08, 0.13, 0.92), Color(0.88, 0.70, 0.34)))
	root_ui.add_child(bot_bar)

	var bot_hbox := HBoxContainer.new()
	bot_hbox.add_theme_constant_override("separation", 14)
	bot_bar.add_child(bot_hbox)

	var text_vbox := VBoxContainer.new()
	text_vbox.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	text_vbox.add_theme_constant_override("separation", 4)
	bot_hbox.add_child(text_vbox)

	lbl_banner_title = Label.new()
	lbl_banner_title.text = "出埃及记 3:1 · 何烈山荒漠干涸河谷（Wadi）摩西牧养羊群（点顶部金色按钮或 [Tab] 实时切换 1 ⇄ 2 画风）"
	lbl_banner_title.add_theme_color_override("font_color", Color(1.0, 0.90, 0.48))
	lbl_banner_title.add_theme_font_size_override("font_size", 16)
	text_vbox.add_child(lbl_banner_title)

	lbl_banner_sub = Label.new()
	lbl_banner_sub.text = "操作提示：左键点击任意 3D 地面走位 · WASD 移动 · 右键拖拽或 [Q/E] 360°旋转视角 · 滚轮拉近细看人物迈步与羊群低头吃草！"
	lbl_banner_sub.add_theme_color_override("font_color", Color(0.86, 0.90, 0.96))
	lbl_banner_sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	text_vbox.add_child(lbl_banner_sub)

	btn_skip_voice = _make_styled_btn("跳过旁白 ›", false)
	btn_skip_voice.visible = false
	btn_skip_voice.pressed.connect(func():
		voice_player.stop()
		_on_voice_finished()
	)
	bot_hbox.add_child(btn_skip_voice)

	btn_primary_action = _make_styled_btn("① 领羊群往何烈山去 · 观看荆棘火焰异象 ›", true)
	btn_primary_action.custom_minimum_size = Vector2(310, 54)
	btn_primary_action.pressed.connect(_on_primary_story_btn)
	bot_hbox.add_child(btn_primary_action)

	quiz_panel = PanelContainer.new()
	quiz_panel.set_anchors_preset(Control.PRESET_CENTER)
	quiz_panel.offset_left = -290
	quiz_panel.offset_right = 290
	quiz_panel.offset_top = -175
	quiz_panel.offset_bottom = 175
	quiz_panel.visible = false
	quiz_panel.add_theme_stylebox_override("panel", _make_panel_style(Color(0.08, 0.11, 0.18, 0.97), Color(0.98, 0.82, 0.36)))
	root_ui.add_child(quiz_panel)

	var qv := VBoxContainer.new()
	qv.add_theme_constant_override("separation", 12)
	quiz_panel.add_child(qv)

	var q_top := HBoxContainer.new()
	qv.add_child(q_top)
	var q_title := Label.new()
	q_title.text = "支线经文印证 · 选做有奖问答（随时可直接跳过！）"
	q_title.add_theme_color_override("font_color", Color(1.0, 0.90, 0.45))
	q_title.add_theme_font_size_override("font_size", 17)
	q_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	q_top.add_child(q_title)

	var btn_skip_q := _make_styled_btn("直接跳过答题 · 返回沙盘 ›", true)
	btn_skip_q.pressed.connect(func(): quiz_panel.visible = false)
	q_top.add_child(btn_skip_q)

	var q_desc := Label.new()
	q_desc.text = "【出埃及记 3:2–3】摩西在何烈山牧羊时看见了什么大异象，促使他转过去观看？（主线零卡关，不想答题可直接跳过）"
	q_desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	qv.add_child(q_desc)

	var q_fb := Label.new()
	q_fb.add_theme_color_override("font_color", Color(0.55, 0.98, 0.72))

	var opt1 := _make_styled_btn("A. 荒漠荆棘被火烧着，枝刺却没有烧毁（出 3:2-3）", false)
	opt1.pressed.connect(func():
		q_fb.text = "✓ 回答正确！奖励 +70 积分！耶和华的使者从荆棘里火焰中向摩西显现呼召他。"
	)
	qv.add_child(opt1)

	var opt2 := _make_styled_btn("B. 海边椰林绿洲燃起篝火", false)
	opt2.pressed.connect(func():
		q_fb.text = "提示：何烈山为干旱花岗岩荒漠山地，异象是一丛荒漠荆棘被火烧着却没有烧毁（可选 A 或直接跳过）。"
	)
	qv.add_child(opt2)
	qv.add_child(q_fb)


func _on_primary_story_btn() -> void:
	if story_step == 0:
		moses_root.visible = true
		moses_waypoints = [Vector3(-19.5, SacredWorldBuilder.get_terrain_height(-19.5, 6.0), 6.0)]
	elif story_step == 1:
		moses_root.visible = true
		moses_waypoints = [
			Vector3(-27.0, SacredWorldBuilder.get_terrain_height(-27.0, -6.5), -6.5),
			Vector3(-22.2, SacredWorldBuilder.get_terrain_height(-22.2, -16.2), -16.2),
		]
	elif story_step == 2:
		_focus_realm_day1_abyss()
	elif story_step == 10:
		_trigger_day1_primordial_light()
	elif story_step == 11:
		_focus_realm_eden()
	else:
		_focus_realm_sinai()


func _focus_realm_sinai() -> void:
	story_step = 0
	day1_light_triggered = false
	day1_light_prog = 0.0
	_set_world_daylight_mode(false)
	_conclude_burning_bush()
	_switch_bgm("res://assets/audio/bgm_sinai.mp3")
	var sx := -17.5
	var sz := 11.4
	moses_waypoints.clear()
	moses_root.visible = true
	moses_root.position = Vector3(sx, SacredWorldBuilder.get_terrain_height(sx, sz), sz)
	moses_root.rotation_degrees.y = 24.0
	cam_target_pos = Vector3(-17.8, 1.8, 10.2)
	cam_yaw_deg = 24.0
	cam_pitch_deg = -29.0
	cam_distance = 19.5
	_refresh_hud_texts(
		"出埃及记 3:1 · 何烈山花岗岩荒漠河谷（Wadi）与摩西牧羊",
		"干旱嶙峋的南西奈红褐花岗岩断崖与干涸砾石河谷中，羊群正在低头寻食耐旱草丛；点击右侧按钮领摩西前往何烈山。",
		"① 领羊群往何烈山去 · 观看荆棘火焰异象 ›"
	)


func _focus_realm_day1_abyss() -> void:
	story_step = 10
	day1_light_triggered = false
	day1_light_prog = 0.0
	_conclude_burning_bush()
	_set_world_daylight_mode(true)
	_update_primordial_day1(1.0)
	_switch_bgm("res://assets/audio/bgm_covenant.mp3")
	moses_waypoints.clear()
	click_ring.visible = false
	cam_target_pos = Vector3(0.0, 0.5, 0.0)
	cam_yaw_deg = 12.0
	cam_pitch_deg = -14.0
	cam_distance = 18.0
	_refresh_hud_texts(
		"创世记 1:1–2 · 起初，地是空虚混沌，渊面黑暗；神的灵运行在水面上",
		"受造时序严正还原：此时尚无穹苍云层（第二日）、尚无陆地山崖与树木（第三日）、尚无日月（第四日），唯有幽暗深渊水面。",
		"④ 宣告「神说：要有光」· 观看黑暗中显现的太初之光 ›"
	)


func _trigger_day1_primordial_light() -> void:
	story_step = 11
	day1_light_triggered = true
	_refresh_hud_texts(
		"创世记 1:3–5 · 神说：「要有光」，就有了光——在无边黑暗深渊中显现太初之光，把光暗分开！",
		"神看光是好的，就把光暗分开了；神称光为昼，称暗为夜（此时仍无山崖树木与太阳实体，纯粹是在黑暗渊面上分开光暗）。",
		"⑤ 进入创世记第 2 章 · 观看伊甸四道河源与始祖 ›"
	)


func _focus_realm_eden() -> void:
	story_step = 3
	day1_light_triggered = false
	day1_light_prog = 0.0
	_set_world_daylight_mode(false)
	# 显现呼召完毕进入创世记启示叙事，何烈山荆棘异象火焰随之止息
	_conclude_burning_bush()
	_switch_bgm("res://assets/audio/bgm_eden.mp3")
	moses_waypoints.clear()
	moses_root.visible = false
	cam_target_pos = Vector3(24.0, 5.8, 1.8)
	cam_yaw_deg = 20.0
	cam_pitch_deg = -29.0
	cam_distance = 22.0
	_refresh_hud_texts(
		"创世记 2:8–25 · 伊甸四道河源与未堕落前并肩守护的亚当夏娃",
		"有河从伊甸流出滋润园子并分为四道，比逊河畔见天然原生金块、香脂与红玛瑙原石；点击园中草地可让亚当与夏娃并肩同行！",
		"① 返回何烈山旷野 · 重温荆棘火焰呼召 ›"
	)


func _refresh_hud_texts(t: String, sub: String, btn_txt: String) -> void:
	if lbl_banner_title != null:
		lbl_banner_title.text = t
	if lbl_banner_sub != null:
		lbl_banner_sub.text = sub
	if btn_primary_action != null:
		btn_primary_action.text = btn_txt


func _add_3d_label(parent: Node3D, txt: String, offset: Vector3, col: Color, fsize: int) -> void:
	var lbl := Label3D.new()
	lbl.text = txt
	lbl.font = cn_font
	lbl.font_size = fsize
	lbl.modulate = col
	lbl.outline_size = 10
	lbl.outline_modulate = Color(0.04, 0.06, 0.10, 0.95)
	lbl.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	lbl.position = offset
	parent.add_child(lbl)


func _make_panel_style(bg: Color, border: Color) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = border
	s.set_border_width_all(2)
	s.set_corner_radius_all(12)
	s.content_margin_left = 12
	s.content_margin_right = 12
	s.content_margin_top = 9
	s.content_margin_bottom = 9
	return s


func _make_styled_btn(txt: String, gold_primary: bool) -> Button:
	var b := Button.new()
	b.text = txt
	var normal := StyleBoxFlat.new()
	normal.bg_color = Color(0.76, 0.42, 0.08, 0.98) if gold_primary else Color(0.14, 0.19, 0.28, 0.95)
	normal.border_color = Color(1.0, 0.88, 0.42) if gold_primary else Color(0.55, 0.65, 0.78, 0.65)
	normal.set_border_width_all(2 if gold_primary else 1)
	normal.set_corner_radius_all(9)
	normal.content_margin_left = 10
	normal.content_margin_right = 10
	normal.content_margin_top = 6
	normal.content_margin_bottom = 6
	b.add_theme_stylebox_override("normal", normal)
	b.add_theme_color_override("font_color", Color(1.0, 0.98, 0.90))
	return b


# ================= 自动化实机 GPU 渲染多机位截图质检 =================
func _start_qa_sequence() -> void:
	_conclude_burning_bush()
	moses_root.position = Vector3(-17.5, SacredWorldBuilder.get_terrain_height(-17.5, 11.4), 11.4)
	moses_root.rotation_degrees.y = 22.0
	_play_moses_anim("Walk")
	cam_target_pos = Vector3(-17.2, 1.8, 10.8)
	cam_yaw_deg = 22.0
	cam_pitch_deg = -28.0
	cam_distance = 18.0
	cam_pivot.position = cam_target_pos
	_apply_camera_spherical()


func _update_qa_sequence(dt: float) -> void:
	qa_timer += dt
	if qa_stage == 0 and qa_timer >= 0.8:
		_save_viewport_png("01_horeb_wadi_wide.png")
		# 机位 2：干涸砾石河谷近景——展示粗毛织袍+天然木牧羊杖摩西与绵羊吃草（无海湾、无椰树、无发光法杖）
		moses_root.rotation_degrees.y = 22.0
		cam_target_pos = moses_root.position + Vector3(-0.3, 0.7, 0.5)
		cam_pivot.position = cam_target_pos
		cam_yaw_deg = 20.0
		cam_pitch_deg = -18.0
		cam_distance = 6.6
		_apply_camera_spherical()
		qa_stage = 1
	elif qa_stage == 1 and qa_timer >= 1.6:
		_save_viewport_png("02_horeb_moses_sheep_closeup.png")
		# 机位 3：何烈山荆棘火焰显现——火焰严格在荒漠多刺荆棘枝刺中燃烧却不烧毁，摩西执朴素木杖观看
		_ignite_burning_bush()
		moses_waypoints.clear()
		moses_root.position = Vector3(-21.4, SacredWorldBuilder.get_terrain_height(-21.4, -16.6), -16.6)
		moses_root.rotation_degrees.y = -36.0
		_play_moses_anim("Idle_Sword")
		cam_target_pos = Vector3(-22.2, 9.6, -17.3)
		cam_pivot.position = cam_target_pos
		cam_yaw_deg = 16.0
		cam_pitch_deg = -18.0
		cam_distance = 6.8
		_apply_camera_spherical()
		qa_stage = 2
	elif qa_stage == 2 and qa_timer >= 2.5:
		_save_viewport_png("03_horeb_burning_thornbush.png")
		# 机位 4：创 1:1-2 起初渊面黑暗（无山崖、无树木、无天光）
		_focus_realm_day1_abyss()
		cam_pivot.position = cam_target_pos
		_apply_camera_spherical()
		qa_stage = 3
	elif qa_stage == 3 and qa_timer >= 3.2:
		_save_viewport_png("04_day1_abyss_darkness.png")
		# 机位 5：创 1:3-5 黑暗中显现太初之光，在深渊水面上把光暗分开（仍无山崖树木）
		_trigger_day1_primordial_light()
		day1_light_prog = 0.96
		_update_primordial_day1(0.1)
		_apply_camera_spherical()
		qa_stage = 4
	elif qa_stage == 4 and qa_timer >= 4.0:
		_save_viewport_png("05_day1_primordial_light.png")
		# 机位 6：切换至创世记第 2 章伊甸四道河源全景（何烈山荆棘火焰已止息，摩西不进入伊甸园）
		_focus_realm_eden()
		cam_pivot.position = cam_target_pos
		_apply_camera_spherical()
		qa_stage = 5
	elif qa_stage == 5 and qa_timer >= 4.8:
		_save_viewport_png("06_eden_four_rivers_wide.png")
		# 机位 7：伊甸园未堕落前亚当与夏娃近景（自然枝叶与晨光含蓄遮映、赤足、无裁剪长袍/无帽/无凉鞋，雄鹿绵羊吃草）
		var adam_ap: AnimationPlayer = adam_data.get("anim")
		if adam_ap != null and adam_ap.has_animation("Wave"):
			adam_ap.play("Wave")
		cam_target_pos = Vector3(23.8, 6.1, 1.9)
		cam_pivot.position = cam_target_pos
		cam_yaw_deg = 12.0
		cam_pitch_deg = -18.0
		cam_distance = 7.6
		_apply_camera_spherical()
		qa_stage = 6
	elif qa_stage == 6 and qa_timer >= 5.6:
		_save_viewport_png("07_eden_adam_eve_closeup.png")
		qa_stage = 7
		get_tree().quit(0)


# ================= 9 秒实机电影运镜自动巡礼（用于导出 30fps MP4 对比视频） =================
func _start_demo_tour() -> void:
	_conclude_burning_bush()
	moses_root.visible = true
	moses_root.position = Vector3(-16.8, SacredWorldBuilder.get_terrain_height(-16.8, 12.8), 12.8)
	moses_waypoints = [Vector3(-19.2, SacredWorldBuilder.get_terrain_height(-19.2, 8.4), 8.4)]
	cam_target_pos = Vector3(-17.4, 1.5, 11.4)
	cam_pivot.position = cam_target_pos
	cam_yaw_deg = 18.0
	cam_pitch_deg = -19.0
	cam_distance = 7.8
	_apply_camera_spherical()


func _update_demo_tour(dt: float) -> void:
	demo_timer += dt
	if demo_timer < 3.1:
		cam_yaw_deg += 8.5 * dt
		cam_target_pos = moses_root.position + Vector3(-0.3, 0.7, 0.6)
		cam_pivot.position = cam_pivot.position.lerp(cam_target_pos, clampf(dt * 4.5, 0.0, 1.0))
		_apply_camera_spherical()
	elif demo_timer < 5.9:
		if story_step < 2:
			story_step = 2
			_ignite_burning_bush()
			moses_waypoints.clear()
			moses_root.position = Vector3(-21.4, SacredWorldBuilder.get_terrain_height(-21.4, -16.6), -16.6)
			moses_root.rotation_degrees.y = -36.0
			_play_moses_anim("Idle_Sword")
			_refresh_hud_texts(
				"出埃及记 3:2–4 · 荆棘被火烧着，枝刺却没有烧毁",
				"耶和华从荆棘里火焰中呼叫摩西，摩西手执朴素天然木牧羊杖在荒漠山岩前敬畏伫立。",
				"③ 进入创世记叙事 · 观看伊甸四河与始祖 ›"
			)
			cam_pivot.position = Vector3(-22.2, 9.6, -17.3)
			cam_yaw_deg = 10.0
			cam_pitch_deg = -18.0
			cam_distance = 6.9
		cam_yaw_deg += 9.0 * dt
		_apply_camera_spherical()
	elif demo_timer < 9.2:
		if story_step < 3:
			_focus_realm_eden()
			eden_couple_walking = true
			eden_couple_target = Vector3(23.8, SacredWorldBuilder.get_terrain_height(23.8, 4.8), 4.8)
			cam_pivot.position = Vector3(23.8, 6.1, 2.4)
			cam_yaw_deg = 6.0
			cam_pitch_deg = -18.0
			cam_distance = 8.6
		cam_yaw_deg += 7.5 * dt
		_apply_camera_spherical()
	else:
		get_tree().quit(0)


func _save_viewport_png(filename: String) -> void:
	var img := get_viewport().get_texture().get_image()
	if img != null:
		img.save_png(qa_dir.path_join(filename))
		print("SAVED_QA_SHOT: ", qa_dir.path_join(filename))
