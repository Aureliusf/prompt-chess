{ pkgs ? import <nixpkgs> {} }:

pkgs.mkShell {
  buildInputs = with pkgs;
    [
      nodejs
      tmux
      git
      jq
    ]
    ++ pkgs.lib.optionals (pkgs ? opencode) [ opencode ];
}
