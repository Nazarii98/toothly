const { withPodfile } = require("expo/config-plugins");

const MARKER = "# withPodsDeploymentTarget";

// Some pods (e.g. AsyncStorage and RNSVG resource bundles) declare an iOS version that
// Xcode no longer accepts. Raises those, and only those, to the app's own minimum.
const SNIPPET = `
    ${MARKER}
    min_ios = podfile_properties['ios.deploymentTarget'] || '15.1'
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |config|
        current = config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if current && Gem::Version.new(current) < Gem::Version.new(min_ios)
          config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = min_ios
        end
      end
    end`;

// The whole react_native_post_install(...) call, up to its closing parenthesis
const ANCHOR = /^ {4}react_native_post_install\([\s\S]*?^ {4}\)$/m;

module.exports = function withPodsDeploymentTarget(config) {
  return withPodfile(config, (cfg) => {
    const { contents } = cfg.modResults;
    if (contents.includes(MARKER)) return cfg;
    if (!ANCHOR.test(contents)) {
      throw new Error(
        "withPodsDeploymentTarget: react_native_post_install was not found in the Podfile",
      );
    }
    cfg.modResults.contents = contents.replace(
      ANCHOR,
      (call) => call + SNIPPET,
    );
    return cfg;
  });
};
