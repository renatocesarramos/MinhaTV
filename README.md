# Minha TV

Aplicativo de TV ao vivo para LG webOS 6+. O pacote pronto está em `dist/br.minhatv.guia_1.0.0_all.ipk`.

## Instalar na TV

1. Conecte a TV e o computador à mesma rede. Na loja da LG, instale **Developer Mode**, entre com sua conta de desenvolvedor LG e ative **Dev Mode Status**. Após a reinicialização, abra o Developer Mode e ative **Key Server**.
2. No computador com Node.js e npm, abra o PowerShell na pasta deste projeto e prepare a CLI.

```powershell
npm.cmd install -g @webos-tools/cli
ares-config --profile tv
ares-setup-device
```

3. Escolha **add**, use o nome `minhatv`, o IP da TV, porta `9922` e usuário `prisoner`. Salve o cadastro. Execute os comandos abaixo e informe a passphrase exibida na TV quando a CLI solicitar.

```powershell
ares-novacom --device minhatv --getkey
ares-device --system-info --device minhatv
ares-install --device minhatv dist/br.minhatv.guia_1.0.0_all.ipk
ares-launch --device minhatv br.minhatv.guia
```

O Developer Mode tem prazo de sessão. Use **EXTEND** antes do vencimento para continuar usando os aplicativos instalados nesse modo. [Instruções oficiais da LG](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app)

## Primeiro acesso e verificação

Informe a URL base do servidor Xtream Codes, incluindo a porta quando fornecida, o usuário e a senha. Os dados ficam no armazenamento local do app. Use **Minha conta → Desconectar** para apagá-los. Prefira HTTPS quando disponível.

1. Conecte a conta e confirme que a lista abre em **Todos**. Use **Ver guia** ou **Ver mosaico** para alternar a visualização. Marque a estrela de um canal para adicioná-lo à faixa de favoritos. Feche e reabra o aplicativo para conferir o acesso salvo.
2. Selecione uma categoria com **OK**. Use as setas para percorrer canais e programas. A grade rola ao percorrer os canais com as setas. Mais canais aparecem conforme você desce.
3. Pressione **OK** em **Agora** para assistir. Confira imagem e áudio. Use **Voltar** para retornar à mesma linha e pressione **OK** em um programa futuro para ver os detalhes.
4. Caso a sincronização falhe, confira o endereço e a permissão de acesso direto à API pelo aplicativo. Para um erro de reprodução, verifique se a conta disponibiliza aquele canal em HLS e se o formato de áudio e vídeo é compatível com o modelo.

## Gerar outro pacote

Na raiz do projeto, execute `ares-package app -o dist`. O pacote contém os arquivos de `app/` e pode ser instalado novamente com `ares-install`.
