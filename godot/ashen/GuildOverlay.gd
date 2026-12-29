extends CanvasLayer

const Lobby = preload("res://ashen/Lobby.tscn")
const PANEL_NAME = "AshenGuildLayer"

static func open_on(host: Node) -> void:
    if host.has_node(PANEL_NAME):
        return
    var overlay = new()
    overlay.name = PANEL_NAME
    overlay.layer = 180
    host.add_child(overlay)
    var panel = Lobby.instantiate()
    panel.embedded = true
    panel.close_requested.connect(overlay.queue_free)
    overlay.add_child(panel)

func _input(event: InputEvent) -> void:
    if event.is_action_pressed("ui_cancel"):
        get_viewport().set_input_as_handled()
        queue_free()
