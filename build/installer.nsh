; The Maker is the same program as the Player, started with --maker.
; The installer also asks for the interface language (English unless another is picked);
; it can be changed later from the language menu inside the programs.

!ifndef BUILD_UNINSTALLER
  !include nsDialogs.nsh
  Var LangCombo
  Var LangChoice

  Function LangPageCreate
    nsDialogs::Create 1018
    Pop $0
    ${NSD_CreateLabel} 0 0 100% 30u "Choose the language of Interactive MP4.$\r$\n$\r$\nYou can change it later from the language menu inside the program."
    Pop $0
    ${NSD_CreateDropList} 0 40u 50% 90u ""
    Pop $LangCombo
    ${NSD_CB_AddString} $LangCombo "English"
    ${NSD_CB_AddString} $LangCombo "Hebrew"
    ${NSD_CB_AddString} $LangCombo "Arabic"
    ${NSD_CB_AddString} $LangCombo "Spanish"
    ${NSD_CB_AddString} $LangCombo "French"
    ${NSD_CB_AddString} $LangCombo "Russian"
    ${NSD_CB_SelectString} $LangCombo "English"
    nsDialogs::Show
  FunctionEnd

  Function LangPageLeave
    ${NSD_GetText} $LangCombo $LangChoice
  FunctionEnd

  !macro customPageAfterChangeDir
    Page custom LangPageCreate LangPageLeave
  !macroend
!endif

!macro customInstall
  CreateShortCut "$SMPROGRAMS\Interactive MP4 Maker.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--maker" "$INSTDIR\resources\app\maker.ico" 0
  CreateShortCut "$DESKTOP\Interactive MP4 Maker.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--maker" "$INSTDIR\resources\app\maker.ico" 0
  ; the chosen language (nothing is written on a silent update, so an earlier choice stays)
  ${If} $LangChoice != ""
    StrCpy $1 "en"
    ${If} $LangChoice == "Hebrew"
      StrCpy $1 "he"
    ${ElseIf} $LangChoice == "Arabic"
      StrCpy $1 "ar"
    ${ElseIf} $LangChoice == "Spanish"
      StrCpy $1 "es"
    ${ElseIf} $LangChoice == "French"
      StrCpy $1 "fr"
    ${ElseIf} $LangChoice == "Russian"
      StrCpy $1 "ru"
    ${EndIf}
    CreateDirectory "$APPDATA\Interactive MP4"
    FileOpen $0 "$APPDATA\Interactive MP4\language.txt" w
    FileWrite $0 $1
    FileClose $0
  ${EndIf}
!macroend

!macro customUnInstall
  Delete "$SMPROGRAMS\Interactive MP4 Maker.lnk"
  Delete "$DESKTOP\Interactive MP4 Maker.lnk"
!macroend
