export namespace main {
	
	export class DiscordProfile {
	    connected: boolean;
	    subscribed: boolean;
	    verified: boolean;
	    id: string;
	    username: string;
	    avatarUrl: string;
	    roles: string[];
	    entitlements: string[];
	    tier: string;
	    message: string;
	    checkedAt: number;
	    loginPending: boolean;
	
	    static createFrom(source: any = {}) {
	        return new DiscordProfile(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.connected = source["connected"];
	        this.subscribed = source["subscribed"];
	        this.verified = source["verified"];
	        this.id = source["id"];
	        this.username = source["username"];
	        this.avatarUrl = source["avatarUrl"];
	        this.roles = source["roles"];
	        this.entitlements = source["entitlements"];
	        this.tier = source["tier"];
	        this.message = source["message"];
	        this.checkedAt = source["checkedAt"];
	        this.loginPending = source["loginPending"];
	    }
	}
	export class PackagePart {
	    sha256: string;
	    size: number;
	
	    static createFrom(source: any = {}) {
	        return new PackagePart(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.sha256 = source["sha256"];
	        this.size = source["size"];
	    }
	}
	export class PackageInfo {
	    id: string;
	    name: string;
	    version: string;
	    gameId: string;
	    kind: string;
	    variant: string;
	    className: string;
	    resource: string;
	    sha256: string;
	    size: number;
	    parts: PackagePart[];
	    instructions: string;
	
	    static createFrom(source: any = {}) {
	        return new PackageInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.version = source["version"];
	        this.gameId = source["gameId"];
	        this.kind = source["kind"];
	        this.variant = source["variant"];
	        this.className = source["className"];
	        this.resource = source["resource"];
	        this.sha256 = source["sha256"];
	        this.size = source["size"];
	        this.parts = this.convertValues(source["parts"], PackagePart);
	        this.instructions = source["instructions"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class InstallReceipt {
	    versionId?: string;
	    channel?: "stable" | "beta";
	    package: PackageInfo;
	    folder: string;
	    auraFile: string;
	    installedAt: number;
	    backup: string;
	
	    static createFrom(source: any = {}) {
	        return new InstallReceipt(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.versionId = source["versionId"];
	        this.channel = source["channel"];
	        this.package = this.convertValues(source["package"], PackageInfo);
	        this.folder = source["folder"];
	        this.auraFile = source["auraFile"];
	        this.installedAt = source["installedAt"];
	        this.backup = source["backup"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class InstallTask {
	    taskId?: string;
	    gameId?: string;
	    packageId: string;
	    name: string;
	    version: string;
	    kind: string;
	    phase: string;
	    received: number;
	    total: number;
	    message: string;
	    backup: string;
	
	    static createFrom(source: any = {}) {
	        return new InstallTask(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.taskId = source["taskId"];
	        this.gameId = source["gameId"];
	        this.packageId = source["packageId"];
	        this.name = source["name"];
	        this.version = source["version"];
	        this.kind = source["kind"];
	        this.phase = source["phase"];
	        this.received = source["received"];
	        this.total = source["total"];
	        this.message = source["message"];
	        this.backup = source["backup"];
	    }
	}
	export class InstallerState {
	    task?: InstallTask;
	    folders: Record<string, string>;
	    installed: InstallReceipt[];
	
	    static createFrom(source: any = {}) {
	        return new InstallerState(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.task = this.convertValues(source["task"], InstallTask);
	        this.folders = source["folders"];
	        this.installed = this.convertValues(source["installed"], InstallReceipt);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class PackageCatalog {
	    configured: boolean;
	    packages: PackageInfo[];
	
	    static createFrom(source: any = {}) {
	        return new PackageCatalog(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.configured = source["configured"];
	        this.packages = this.convertValues(source["packages"], PackageInfo);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	

}

