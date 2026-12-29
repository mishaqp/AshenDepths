extends Control

signal close_requested
var embedded := false

const Client = preload("res://ashen/Client.gd")
const SAVE := "user://ashen_profiles_v1.json"
const GOLD := Color("f5c27b")
const PALE := Color("e6e5d9")
const MUTED := Color("a6b1bd")
const ROLES := ["Страж", "Следопыт", "Чародей"]
var api = Client.new()
var profiles: Array = []
var snapshot: Dictionary = {}
var tab := 0
var role := 1
var chosen := 0
var notice: Label
var blocks: VBoxContainer
var title: Label
var scroll: ScrollContainer
var fields: Dictionary = {}
var elapsed := 0.0
var banner: Texture2D
var next_frame := false
var previous := ""
var pending := false

func _ready():
    add_child(api)
    var art = Image.new()
    if art.load_svg_from_string(FileAccess.get_file_as_string("res://ashen/banner.txt"))==OK:
        banner=ImageTexture.create_from_image(art)
    if FileAccess.file_exists(SAVE):
        var saved = JSON.parse_string(FileAccess.get_file_as_string(SAVE))
        if saved is Array:
            profiles = saved
    var bg := ColorRect.new()
    bg.color = Color("10151d")
    add_child(bg)
    bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    var edge := MarginContainer.new()
    add_child(edge)
    edge.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    for side in ["top","left","bottom","right"]:
        edge.add_theme_constant_override("margin_"+side,26)
    var col := VBoxContainer.new()
    edge.add_child(col)
    col.add_theme_constant_override("separation",16)
    if embedded:
        button(col,"‹   В главное меню",func(): close_requested.emit())
    title = label(col,"ASHEN  DEPTHS",36,GOLD)
    notice = label(col,"Локальный сервер  ·  127.0.0.1",22,MUTED)
    scroll = ScrollContainer.new()
    col.add_child(scroll)
    scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
    scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
    blocks = VBoxContainer.new()
    blocks.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    blocks.add_theme_constant_override("separation",14)
    scroll.add_child(blocks)
    draw_page()

func label(parent, text: String, size := 26, color := PALE) -> Label:
    var node := Label.new()
    node.text = text
    node.add_theme_font_size_override("font_size",size)
    node.add_theme_color_override("font_color",color)
    node.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    parent.add_child(node)
    return node

func row():
    var box := HBoxContainer.new()
    box.add_theme_constant_override("separation",10)
    blocks.add_child(box)
    return box

func button(parent,text: String,action: Callable,active := false):
    var node := Button.new()
    node.text = text
    node.custom_minimum_size = Vector2(0,78)
    node.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    node.add_theme_font_size_override("font_size",25)
    node.add_theme_color_override("font_color", Color("1d140b") if active else PALE)
    var style := StyleBoxFlat.new()
    style.bg_color = GOLD if active else Color("273340")
    style.set_corner_radius_all(10)
    node.add_theme_stylebox_override("normal",style)
    node.pressed.connect(action)
    parent.add_child(node)
    return node

func input(id,hint,initial := ""):
    var e := LineEdit.new()
    e.placeholder_text = hint
    e.text = fields.get(id,initial)
    e.max_length = 120 if id == "text" else 18
    e.custom_minimum_size.y = 76
    e.add_theme_font_size_override("font_size",26)
    e.text_changed.connect(func(t): fields[id]=t)
    blocks.add_child(e)
    return e

func redraw():
    if not next_frame:
        next_frame=true
        call_deferred("draw_page")

func select_tab(index):
    tab=index
    scroll.scroll_vertical=0
    redraw()

func choose(index):
    role=index
    redraw()

func set_item(index):
    chosen=index
    redraw()

func use_profile(t):
    if pending:return
    api.token=t
    command("state")

func back():
    if pending:return
    api.token=""
    snapshot={}
    fields.clear()
    previous=""
    notice.text="Локальные профили"
    select_tab(0)

func command(action:String, payload:Dictionary={}, quiet:=false):
    if pending:return
    pending=true
    var reply:Dictionary = await api.send(action,payload)
    pending=false
    if reply.has("error"):
        notice.text=reply.error
        if action=="state" and reply.error=="Профиль не найден":
            api.token=""
        return
    if action=="register":
        profiles.append({"name":reply.me.name,"token":api.token})
        var f=FileAccess.open(SAVE,FileAccess.WRITE)
        if f:
            f.store_string(JSON.stringify(profiles))
            f.close()
        fields.clear()
    if action=="say":fields.text=""
    if not quiet:
        notice.text=reply.message if reply.message!="" else "На связи  ·  "+reply.me.name
    elif notice.text.begins_with("Запустите"):notice.text="На связи"
    snapshot=reply
    var data=reply.duplicate()
    data.erase("now")
    data.erase("message")
    var current=JSON.stringify(data)
    if not quiet or current!=previous:
        previous=current
        redraw()

func _process(delta):
    if snapshot.is_empty():return
    elapsed+=delta
    if elapsed>=1.3 and not pending:
        elapsed=0.0
        if not (get_viewport().gui_get_focus_owner() is LineEdit) and not get_viewport().gui_is_dragging():
            command("state",{},true)

func begin_solo():
    if not pending:get_tree().change_scene_to_file("res://scenes/StudioIntro.tscn")

func hit(strong:bool):
    command("hit",{"stage":int(snapshot.guild.raid.stage),"skill":strong})

func post_lot():
    command("sell",{"item":chosen,"price":int(fields.get("price","15"))})

func show_banner():
    if banner==null:return
    var image=TextureRect.new()
    image.texture=banner
    image.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
    image.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_COVERED
    image.custom_minimum_size.y=310
    blocks.add_child(image)

func confirm_leave():
    var confirm=ConfirmationDialog.new()
    confirm.dialog_text="Выйти из отряда? Пустая гильдия будет распущена."
    add_child(confirm)
    confirm.confirmed.connect(command.bind("leave"))
    confirm.visibility_changed.connect(func():
        if not confirm.visible:confirm.queue_free())
    confirm.popup_centered()

func draw_page():
    next_frame=false
    var y=scroll.scroll_vertical
    for node in blocks.get_children():
        blocks.remove_child(node)
        node.queue_free()
    if snapshot.is_empty():
        title.text="ASHEN  DEPTHS"
        show_banner()
        label(blocks,"Зал гильдий",44)
        label(blocks,"До восьми героев в отряде. Сменяйте друг друга в бою и торгуйте добычей.",24,MUTED)
        for profile in profiles:
            button(blocks,"Войти · "+profile.name,use_profile.bind(profile.token))
        input("nick","Имя нового героя")
        var pick=row()
        for i in 3:button(pick,ROLES[i],choose.bind(i),role==i)
        button(blocks,"Создать героя",func():command("register",{"name":fields.get("nick",""),"role":role}),true)
        if not embedded and ResourceLoader.exists("res://scenes/StudioIntro.tscn"):
            button(blocks,"Одиночная игра",begin_solo)
        label(blocks,"Сетевая сумка и монеты хранятся отдельно от одиночного героя.",22,MUTED)
        return
    var p=snapshot.me
    title.text="%s   ·   %d монет" % [p.name,p.coins]
    var tabs=row()
    for i in 3:button(tabs,["Рейд","Гильдия","Рынок"][i],select_tab.bind(i),tab==i)
    button(tabs,"Смена",back)
    var g=snapshot.guild
    if g==null and tab!=2:
        label(blocks,"Соберите отряд",32,GOLD)
        input("guild","Название гильдии")
        button(blocks,"Основать гильдию",func():command("create",{"name":fields.get("guild","")}),true)
        for group in snapshot.guilds:
            button(blocks,"Вступить · %s  (%d/8)"%[group.name,group.count],command.bind("join",{"id":group.id}))
    elif tab==0:
        show_banner()
        var raid=g.raid
        label(blocks,"Глубина %d  ·  %s"%[raid.stage,g.name],25,GOLD)
        label(blocks,raid.boss,40)
        var bar=ProgressBar.new()
        bar.max_value=raid.max
        bar.value=raid.hp
        bar.custom_minimum_size.y=30
        bar.show_percentage=false
        blocks.add_child(bar)
        label(blocks,"%d / %d  HP   ·   заряд %d / 3"%[raid.hp,raid.max,p.charge],26)
        var actions=row()
        button(actions,"Атака",hit.bind(false),true)
        button(actions,"Сильный удар",hit.bind(true)).disabled=p.charge<3
        label(blocks,"Ударьте в течение 6 секунд после союзника, чтобы добавить 8 урона. Победите вместе и получите по 30 монет.",23,MUTED)
        for m in snapshot.members:label(blocks,"%s   ·   %s   ·   %d урона"%[m.name,ROLES[m.role],m.damage],24)
    elif tab==1:
        label(blocks,g.name+"   ·   %d/8"%snapshot.members.size(),36,GOLD)
        for m in snapshot.members:label(blocks,m.name+"    "+ROLES[m.role])
        input("text","Сообщение для гильдии")
        button(blocks,"Отправить",func():command("say",{"text":fields.get("text","")}),true)
        button(blocks,"Покинуть гильдию",confirm_leave)
    else:
        label(blocks,"Сумка   ·   усиление +%d"%int(p.power),30,GOLD)
        for i in 3:button(blocks,"%s   × %d"%[snapshot.goods[i],p.bag[i]],set_item.bind(i),chosen==i)
        button(blocks,"Кузница · по 1 каждого за +2 к урону",command.bind("forge"))
        input("price","Цена в монетах","15")
        button(blocks,"Продать 1 шт. · "+snapshot.goods[chosen],post_lot,true)
        label(blocks,"Торги",30,GOLD)
        for lot in snapshot.lots:
            var own=lot.owner==p.id
            label(blocks,"%s   ·   %s"%[lot.seller,snapshot.goods[lot.item]])
            button(blocks,("Снять" if own else "Купить")+" · %d монет"%lot.price,command.bind("cancel" if own else "buy",{"id":lot.id}))
    label(blocks,"Летопись",25,GOLD)
    for e in snapshot.events.slice(0,8):label(blocks,e.text,22,MUTED)
    scroll.set_deferred("scroll_vertical",y)
