extends RefCounted

static var _frames_cache: Dictionary = {}

static func get_sprite_frames(actor_key: String, fps: float = 13.5) -> SpriteFrames:
	if _frames_cache.has(actor_key):
		return _frames_cache[actor_key]

	var sf := SpriteFrames.new()
	sf.set_animation_loop("default", true)
	sf.set_animation_speed("default", fps)

	var loaded_tex: Array[Texture2D] = []
	for i in range(24):
		var p := "res://assets/hd2d_frames/%s/frame_%02d.png" % [actor_key, i]
		var tex := load(p) as Texture2D
		if tex != null:
			loaded_tex.append(tex)

	# 往返无缝循环（0..23..1），消除首尾帧跳变，呼吸、挥手、迈步与低头吃草自然连贯
	for i in range(loaded_tex.size()):
		sf.add_frame("default", loaded_tex[i])
	if loaded_tex.size() > 2:
		for i in range(loaded_tex.size() - 2, 0, -1):
			sf.add_frame("default", loaded_tex[i])

	_frames_cache[actor_key] = sf
	return sf


static func create_hd2d_sprite(actor_key: String, world_height_m: float, phase_offset: float = 0.0, tint: Color = Color(1, 1, 1, 1)) -> AnimatedSprite3D:
	var spr := AnimatedSprite3D.new()
	spr.name = "HD2DSprite_" + actor_key
	var sf := get_sprite_frames(actor_key)
	spr.sprite_frames = sf

	# 384x384 画布中人物/动物脚底锚定在底部 y=376，设置 offset.y = 184 让脚底紧贴 3D 地面 (y=0)
	spr.pixel_size = world_height_m / 356.0
	spr.offset = Vector2(0.0, 184.0)
	spr.billboard = BaseMaterial3D.BILLBOARD_FIXED_Y
	spr.shaded = true
	spr.alpha_cut = SpriteBase3D.ALPHA_CUT_OPAQUE_PREPASS
	spr.alpha_scissor_threshold = 0.42
	spr.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	spr.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
	spr.modulate = tint

	var total := sf.get_frame_count("default")
	if total > 0:
		spr.frame = int(abs(phase_offset * 7.0)) % total
	spr.play("default")
	return spr
