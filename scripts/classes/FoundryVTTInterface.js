import { HTMLToScene } from './HTMLToScene.js';

/**
 * @module html-to-scene.FoundryVTTInterface
 */

class FoundryVTTInterface {
	// ApplicationV2 APIs used by Foundry VTT 14.
	static get ApplicationV2() {
		return globalThis.foundry?.applications?.api?.ApplicationV2 ?? globalThis.ApplicationV2;
	}
	static get DocumentSheetV2() {
		return globalThis.foundry?.applications?.api?.DocumentSheetV2 ?? globalThis.DocumentSheetV2;
	}
	static get DialogV2() {
		return globalThis.foundry?.applications?.api?.DialogV2 ?? globalThis.DialogV2;
	}
	static get HandlebarsApplicationMixin() {
		return globalThis.foundry?.applications?.api?.HandlebarsApplicationMixin;
	}
	/**
	 *  FOUNDRY VTT SPECIFIC
	 */

	//Default game
	static get game() {
		return globalThis.game;
	}
	// Document
	static get Document() {
		return globalThis.Document;
	}
	static get ClientDatabaseBackend() {
		return globalThis.ClientDatabaseBackend;
	}
	static get DocumentCollection() {
		return globalThis.DocumentCollection;
	}
	static get WorldCollection() {
		return globalThis.WorldCollection;
	}
	static get CompendiumCollection() {
		return globalThis.CompendiumCollection;
	}
	// Actor
	static get Actor() {
		return globalThis.Actor;
	}
	static get Actors() {
		return globalThis.Actors;
	}
	static get ActorSheet() {
		return globalThis.ActorSheet;
	}
	static get ActorDirectory() {
		return globalThis.ActorDirectory;
	}
	// Chat
	static get ChatMessage() {
		return globalThis.ChatMessage;
	}
	static get Messages() {
		return globalThis.Messages;
	}
	static get ChatLog() {
		return globalThis.ChatLog;
	}
	// Combat Encounter
	static get Combat() {
		return globalThis.Combat;
	}
	static get CombatEncounters() {
		return globalThis.CombatEncounters;
	}
	static get CombatTracker() {
		return globalThis.CombatTracker;
	}
	// Item
	static get Item() {
		return globalThis.Item;
	}
	static get Items() {
		return globalThis.Items;
	}
	static get ItemSheet() {
		return globalThis.ItemSheet;
	}
	static get ItemDirectory() {
		return globalThis.ItemDirectory;
	}
	// Folder
	static get Folder() {
		return globalThis.Folder;
	}
	static get Folders() {
		return globalThis.Folders;
	}
	static get FolderConfig() {
		return globalThis.FolderConfig;
	}
	// Journal Entry
	static get JournalEntry() {
		return globalThis.JournalEntry;
	}
	static get Journal() {
		return globalThis.Journal;
	}
	static get JournalSheet() {
		return globalThis.JournalSheet;
	}
	static get JournalDirectory() {
		return globalThis.JournalDirectory;
	}
	// Macro
	static get Macro() {
		return globalThis.Macro;
	}
	static get Macros() {
		return globalThis.Macros;
	}
	static get MacroConfig() {
		return globalThis.MacroConfig;
	}
	static get MacroDirectory() {
		return globalThis.MacroDirectory;
	}
	// Playlist
	static get Playlist() {
		return globalThis.Playlist ?? globalThis.foundry?.documents?.Playlist;
	}
	static get Playlists() {
		return globalThis.Playlists;
	}
	static get PlaylistConfig() {
		return globalThis.PlaylistConfig;
	}
	static get PlaylistDirectory() {
		return globalThis.PlaylistDirectory;
	}
	// RollTable
	static get RollTable() {
		return globalThis.RollTable;
	}
	static get RollTables() {
		return globalThis.RollTables;
	}
	static get RollTableConfig() {
		return globalThis.RollTableConfig;
	}
	static get RollTableDirectory() {
		return globalThis.RollTableDirectory;
	}
	// Scene
	static get Scene() {
		return globalThis.Scene ?? globalThis.foundry?.documents?.Scene;
	}
	static get Scenes() {
		return globalThis.Scenes;
	}
	static get SceneConfig() {
		return globalThis.SceneConfig ?? globalThis.foundry?.applications?.sheets?.SceneConfig;
	}
	static get SceneDirectory() {
		return globalThis.SceneDirectory;
	}
	static get SceneNavigation() {
		return globalThis.SceneNavigation;
	}
	// Setting
	static get ClientSettings() {
		return globalThis.ClientSettings;
	}
	static get Settings() {
		return globalThis.Settings;
	}
	// User
	static get User() {
		return globalThis.User;
	}
	static get Users() {
		return globalThis.Users;
	}
	static get UserConfig() {
		return globalThis.UserConfig;
	}
	static get PlayerList() {
		return globalThis.PlayerList;
	}
	//Application Building Blocks
	static get Application() {
		return globalThis.Application ?? globalThis.foundry?.applications?.api?.ApplicationV2;
	}
	static get FormApplication() {
		return globalThis.FormApplication;
	}
	static get DocumentSheet() {
		return globalThis.DocumentSheet ?? globalThis.foundry?.applications?.api?.DocumentSheetV2;
	}
	static get Dialog() {
		return globalThis.Dialog;
	}
	static get ContextMenu() {
		return globalThis.ContextMenu;
	}
	static get FilePicker() {
		return globalThis.FilePicker;
	}
	static get Tabs() {
		return globalThis.Tabs;
	}
	static get TextEditor() {
		return globalThis.TextEditor;
	}
	static get DragDrop() {
		return globalThis.DragDrop;
	}
	// Dice Rolling
	static get Roll() {
		return globalThis.Roll;
	}
	static get RollTerm() {
		return globalThis.RollTerm;
	}
	static get MersenneTwister() {
		return globalThis.MersenneTwister;
	}
	static get DiceTerm() {
		return globalThis.DiceTerm;
	}
	static get MathTerm() {
		return globalThis.MathTerm;
	}
	static get NumericTerm() {
		return globalThis.NumericTerm;
	}
	static get OperatorTerm() {
		return globalThis.OperatorTerm;
	}
	static get PoolTerm() {
		return globalThis.PoolTerm;
	}
	static get StringTerm() {
		return globalThis.StringTerm;
	}
	// Dice Types
	static get Die() {
		return globalThis.Die;
	}
	static get Coin() {
		return globalThis.Coin;
	}
	static get FateDie() {
		return globalThis.FateDie;
	}
	//Other Major Components
	static get AudioHelper() {
		return globalThis.AudioHelper;
	}
	static get ImageHelper() {
		return globalThis.ImageHelper;
	}
	static get Sound() {
		return globalThis.Sound;
	}
	static get VideoHelper() {
		return globalThis.VideoHelper;
	}
	static get Game() {
		return globalThis.Game;
	}
	static get GameTime() {
		return globalThis.GameTime;
	}
	static get AVMaster() {
		return globalThis.AVMaster;
	}
	static get AVClient() {
		return globalThis.AVClient;
	}
	static get SimplePeerAVClient() {
		return globalThis.SimplePeerAVClient;
	}
	static get Hooks() {
		return globalThis.Hooks;
	}
	static get KeyboardManager() {
		return globalThis.KeyboardManager;
	}
	static get SocketInterface() {
		return globalThis.SocketInterface;
	}
	//Other
	static get CONFIG() {
		return globalThis.CONFIG;
	}

	/**
	 * HTML TO SCENE EXTRAS
	 */

	static get updateRate() {
		return HTMLToScene.getUpdateRateInMs();
	}

	static get iFrameReady() {
		Hooks.call('htmlToSceneIFrameReady', this);
	}

	static get iFrameUpdated() {
		Hooks.call('htmlToSceneIFrameUpdated', this);
	}
}

export { FoundryVTTInterface };
