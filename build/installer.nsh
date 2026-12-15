; The Maker is the same program as the Player, started with --maker.
!macro customInstall
  CreateShortCut "$SMPROGRAMS\Interactive MP4 Maker.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--maker" "$INSTDIR\resources\app\maker.ico" 0
  CreateShortCut "$DESKTOP\Interactive MP4 Maker.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--maker" "$INSTDIR\resources\app\maker.ico" 0
!macroend

!macro customUnInstall
  Delete "$SMPROGRAMS\Interactive MP4 Maker.lnk"
  Delete "$DESKTOP\Interactive MP4 Maker.lnk"
!macroend
