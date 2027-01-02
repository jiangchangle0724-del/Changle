"""The Shortcut that sends statements to MoneyLens's inbox, unsigned: python3 make.py OUT. Nobody's key is in it: it asks for one as it is added."""
import plistlib, sys

KEY, LOOP, NAME, SENT, WHY, TEST = (f"{n * 11111111:08d}-C0DE-4000-A000-C0DEC0DEC0DE" for n in range(1, 7))

def text(*parts):
    """Words with what other steps made among them."""
    said, held = "", {}
    for part in parts:
        if isinstance(part, str):
            said += part
        else:
            held["{%d, 1}" % len(said)] = part
            said += "\ufffc"
    return {"Value": {"string": said, **({"attachmentsByRange": held} if held else {})}, "WFSerializationType": "WFTextTokenString"}

made = lambda uuid, name: {"OutputUUID": uuid, "Type": "ActionOutput", "OutputName": name}
it = {"Type": "Variable", "VariableName": "Repeat Item"}
given = lambda what: {"Value": what, "WFSerializationType": "WFTextTokenAttachment"}
step = lambda kind, **how: {"WFWorkflowActionIdentifier": "is.workflow.actions." + kind, "WFWorkflowActionParameters": how}
row = lambda key, value: {"WFItemType": 0, "WFKey": text(key), "WFValue": value}

actions = [
    step("gettext", UUID=KEY, WFTextActionText="", CustomOutputName="Key"),
    step("repeat.each", GroupingIdentifier=LOOP, WFControlFlowMode=0, WFInput=given({"Type": "ExtensionInput"})),
    step("properties.files", UUID=NAME, WFContentItemPropertyName="Name", WFInput=given(it)),
    step("downloadurl", UUID=SENT, WFURL="https://money.changle.ca/inbox", WFHTTPMethod="POST", WFHTTPBodyType="File", ShowHeaders=True, Advanced=True,
         WFRequestVariable=given(it),
         WFHTTPHeaders={"Value": {"WFDictionaryFieldValueItems": [row("Authorization", text("Bearer ", made(KEY, "Key")))]}, "WFSerializationType": "WFDictionaryFieldValue"}),
    step("repeat.each", GroupingIdentifier=LOOP, WFControlFlowMode=2, UUID=WHY),
    step("notification", WFNotificationActionTitle="心里有数 · MoneyLens", WFNotificationActionBody=text("送到了 · Sent ", made(SENT, "Contents of URL"))),
]
plistlib.dump({
    "WFWorkflowActions": actions,
    "WFWorkflowClientVersion": "2607.0.3",
    "WFWorkflowMinimumClientVersion": 900, "WFWorkflowMinimumClientVersionString": "900",
    "WFWorkflowHasOutputFallback": False, "WFWorkflowHasShortcutInputVariables": True,
    "WFWorkflowIcon": {"WFWorkflowIconStartColor": 463140863, "WFWorkflowIconGlyphNumber": 59511},
    "WFWorkflowImportQuestions": [{"ActionIndex": 0, "Category": "Parameter", "DefaultValue": "", "ParameterKey": "WFTextActionText",
                                   "Text": "粘贴你的钥匙：心里有数 → 导入账单 → 用邮件或分享菜单发账单 → 复制钥匙\nPaste your key: MoneyLens → Import → Send statements by email or the share menu → Copy key"}],
    "WFWorkflowInputContentItemClasses": ["WFGenericFileContentItem", "WFPDFContentItem"],
    "WFWorkflowOutputContentItemClasses": [],
    "WFWorkflowTypes": ["ActionExtension"],
    "WFQuickActionSurfaces": [],
}, open(sys.argv[1], "wb"), fmt=plistlib.FMT_BINARY)
