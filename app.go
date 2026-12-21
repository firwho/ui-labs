package main

import (
	"context"
	"fmt"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// App struct
type App struct {
	ctx       context.Context
	auth      *authClient
	installer *packageInstaller
	copyText  func(string) error
}

func (a *App) ChooseGameFolder() string {
	if a.ctx == nil {
		return ""
	}
	folder, err := runtime.OpenDirectoryDialog(a.ctx, runtime.OpenDialogOptions{Title: "Select World of Warcraft game folder"})
	if err != nil {
		return ""
	}
	return folder
}

// NewApp creates a new App application struct
func NewApp() *App {
	return &App{auth: newAuthClient(), installer: newPackageInstaller()}
}

// startup is called when the app starts. The context is saved
// so we can call the runtime methods
func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	go a.DiscordProfile()
}

// Greet returns a greeting for the given name
func (a *App) Greet(name string) string {
	return fmt.Sprintf("Hello %s, It's show time!", name)
}
