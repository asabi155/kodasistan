const path = require('path');

module.exports = {
  target: 'node',
  mode: 'production',
  entry: './packages/extension/src/extension.ts',
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'extension.js',
    libraryTarget: 'commonjs2',
    devtoolModuleFilenameTemplate: '../[resource-path]'
  },
  devtool: 'source-map',
  externals: {
    vscode: 'commonjs vscode'
  },
  resolve: {
    extensions: ['.ts', '.js'],
    alias: {
      '@agents': path.resolve(__dirname, 'packages/extension/src/agents'),
      '@core': path.resolve(__dirname, 'packages/core/src'),
      '@chat': path.resolve(__dirname, 'packages/extension/src/chat'),
      '@managers': path.resolve(__dirname, 'packages/extension/src/managers'),
      '@search': path.resolve(__dirname, 'packages/extension/src/search'),
      '@completion': path.resolve(__dirname, 'packages/extension/src/completion'),
      '@codelens': path.resolve(__dirname, 'packages/extension/src/codelens'),
      '@tools': path.resolve(__dirname, 'packages/core/src/tools')
    }
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        exclude: /node_modules/,
        use: [
          {
            loader: 'ts-loader'
          }
        ]
      }
    ]
  }
};
