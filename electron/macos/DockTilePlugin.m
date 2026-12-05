#import <AppKit/AppKit.h>

static NSString *customDockIconPath(void) {
  NSString *profile = [[NSBundle bundleForClass:NSClassFromString(@"MeridiemDockTilePlugin")]
      objectForInfoDictionaryKey:@"MeridiemProfileName"] ?: @"Meridiem";
  return [NSString stringWithFormat:@"Library/Application Support/%@/icons/custom-dock-icon@2x.png", profile];
}

@interface MeridiemDockTilePlugin : NSObject <NSDockTilePlugIn>
@property(nonatomic, strong) NSDockTile *tile;
@property(nonatomic, strong) NSTimer *refreshTimer;
@property(nonatomic, copy) NSString *lastIconSignature;
@end

@implementation MeridiemDockTilePlugin

- (void)setDockTile:(NSDockTile *)dockTile {
  self.tile = dockTile;
  [self.refreshTimer invalidate];
  self.refreshTimer = nil;
  self.lastIconSignature = nil;

  if (dockTile != nil) {
    self.refreshTimer = [NSTimer scheduledTimerWithTimeInterval:1.0
                                                          target:self
                                                        selector:@selector(refreshDockTile)
                                                        userInfo:nil
                                                         repeats:YES];
  }
  [self updateDockTile];
}

- (void)refreshDockTile {
  if (self.tile == nil) {
    return;
  }

  NSString *iconPath = [NSHomeDirectory() stringByAppendingPathComponent:customDockIconPath()];
  NSDictionary *attributes = [[NSFileManager defaultManager]
      attributesOfItemAtPath:iconPath
                        error:nil];
  NSDate *modificationDate = attributes[NSFileModificationDate];
  NSNumber *fileSize = attributes[NSFileSize];
  NSString *signature = [NSString stringWithFormat:@"%@:%@", modificationDate, fileSize];
  if (![signature isEqualToString:self.lastIconSignature]) {
    self.lastIconSignature = signature;
    [self updateDockTile];
  }
}

- (void)updateDockTile {
  if (self.tile == nil) {
    return;
  }

  NSString *iconPath = [NSHomeDirectory() stringByAppendingPathComponent:customDockIconPath()];
  NSImage *image = [[NSImage alloc] initWithContentsOfFile:iconPath];
  if (image == nil) {
    self.tile.contentView = nil;
    return;
  }

  // The saved PNG is a 1024px @2x asset, so expose it to AppKit as a
  // 512-point image while retaining its full pixel resolution.
  image.size = NSMakeSize(512.0, 512.0);
  NSImageView *imageView = [[NSImageView alloc]
      initWithFrame:NSMakeRect(0.0, 0.0, self.tile.size.width,
                               self.tile.size.height)];
  imageView.image = image;
  imageView.imageScaling = NSImageScaleProportionallyUpOrDown;
  imageView.imageAlignment = NSImageAlignCenter;
  self.tile.contentView = imageView;
  [self.tile display];
}

@end
