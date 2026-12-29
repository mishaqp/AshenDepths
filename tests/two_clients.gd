extends SceneTree
const Lobby = preload("res://ashen/Lobby.tscn")
func _initialize():
    call_deferred("_test")

func _test():
    var port = OS.get_cmdline_user_args()[0].to_int()
    var overlay = load("res://ashen/GuildOverlay.gd")
    overlay.open_on(root)
    overlay.open_on(root)
    var hall = root.get_node("AshenGuildLayer").get_child(0)
    if not hall.embedded:
        quit(1)
        return
    hall.close_requested.emit()
    await process_frame
    if root.has_node("AshenGuildLayer"):
        quit(1)
        return
    print("GODOT overlay OK")
    var a = Lobby.instantiate()
    var b = Lobby.instantiate()
    root.add_child(a)
    root.add_child(b)
    a.api.port = port
    b.api.port = port
    var x = await a.api.send("register",{"name":"Ива","role":1})
    var y = await b.api.send("register",{"name":"Кедр","role":0})
    if not x.has("me") or not y.has("me"):
        print("FAIL ",x.get("error","")," ",y.get("error",""))
        quit(1)
        return
    await a.command("create",{"name":"Север"})
    await b.command("join",{"id":a.snapshot.guild.id})
    await a.command("hit",{"stage":1})
    await b.command("hit",{"stage":1})
    await a.command("state")
    print("GODOT raid ",a.snapshot.guild.raid.hp," | ",b.snapshot.guild.raid.hp," members ",a.snapshot.members.size())
    if a.snapshot.guild.raid.hp!=87 or b.snapshot.guild.raid.hp!=87 or a.snapshot.members.size()!=2:
        quit(1)
        return
    a.select_tab(2)
    b.select_tab(2)
    await a.command("sell",{"item":1,"price":20})
    await b.command("buy",{"id":a.snapshot.lots[0].id})
    await a.command("state")
    print("GODOT trade ",a.snapshot.me.coins," | ",b.snapshot.me.coins," lots ",b.snapshot.lots.size())
    if a.snapshot.me.coins!=95 or b.snapshot.me.coins!=55 or b.snapshot.me.bag[1]!=2 or not a.snapshot.lots.is_empty():
        quit(1)
        return
    a.select_tab(1)
    b.select_tab(1)
    await b.command("say",{"text":"Вперёд!"})
    await a.command("state")
    var msg = a.snapshot.events.front().text
    print("GODOT chat ",msg)
    for i in 3:await process_frame
    quit(0 if msg.contains("Вперёд!") else 1)
